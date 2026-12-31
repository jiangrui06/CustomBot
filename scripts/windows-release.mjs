// Windows x64 only. "verify" reads artifacts without running an installer or changing the checkout.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { release } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { gunzipSync } from "node:zlib";
import { parse } from "yaml";
import { checkEmbeddedIcons, checkWebIcons, checkWindowsIcons } from "./windows-icons.mjs";

const require = createRequire(import.meta.url);
const json = path => JSON.parse(readFileSync(path, "utf8"));
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const history = json(new URL("./windows-releases.json", import.meta.url));

export function checkVersion(value) {
  if (typeof value !== "string" || !/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(value)) {
    throw new Error("Expected a stable Windows version (x.y.z)");
  }
  return value;
}

function installerVersion(file) {
  if (process.platform !== "win32") throw new Error("Windows is required to check installer version resources");
  const script = "$v=[Diagnostics.FileVersionInfo]::GetVersionInfo($env:CUSTOMBOT_INSTALLER); if($v.ProductName -ne 'CustomBot'){exit 1}; $v.ProductVersion";
  return execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script],
    { windowsHide: true, encoding: "utf8", env: { ...process.env, CUSTOMBOT_INSTALLER: file } }).trim();
}

async function digest(dir, file) {
  const path = join(dir, file);
  const stat = lstatSync(path);
  if (!stat.isFile() || !stat.size) throw new Error("Missing or empty artifact: " + file);
  const sha256 = createHash("sha256"), sha512 = createHash("sha512");
  let size = 0;
  for await (const chunk of createReadStream(path)) {
    sha256.update(chunk);
    sha512.update(chunk);
    size += chunk.length;
  }
  if (size !== stat.size) throw new Error("Artifact changed during verification: " + file);
  return { file, size, sha256: sha256.digest("hex"), sha512: sha512.digest("base64") };
}

export async function checkArtifacts(dir, version, versionOf = installerVersion) {
  const name = `CustomBot-${checkVersion(version)}-setup.exe`;
  const metadata = await digest(dir, "latest.yml");
  if (metadata.size > 1024 * 1024) throw new Error("Unexpected update metadata size");
  const feed = parse(readFileSync(join(dir, metadata.file), "utf8"), { maxAliasCount: 0 });
  const file = feed?.files?.[0];
  if (feed?.version !== version || feed.path !== name || !Array.isArray(feed.files) || feed.files.length !== 1 ||
      file?.url !== name || file.sha512 !== feed.sha512 || !Number.isSafeInteger(file.size) || file.size < 1) {
    throw new Error("Inconsistent Windows update metadata");
  }
  const installer = await digest(dir, name);
  if (installer.size !== file.size || installer.sha512 !== file.sha512) throw new Error("Installer differs from update metadata");
  if (versionOf(resolve(dir, name)) !== version) throw new Error("Installer product version mismatch");
  const blockmap = await digest(dir, name + ".blockmap");
  try {
    const map = JSON.parse(gunzipSync(readFileSync(join(dir, blockmap.file)), { maxOutputLength: 32 * 1024 * 1024 }));
    const part = map.files[0];
    if (map.version !== "2" || map.files.length !== 1 || part.name !== "file" || part.offset !== 0 ||
        !Array.isArray(part.sizes) || !Array.isArray(part.checksums) || part.sizes.length !== part.checksums.length ||
        !part.sizes.every(n => Number.isSafeInteger(n) && n > 0) || !part.checksums.every(x => typeof x === "string" && x) ||
        part.sizes.reduce((sum, n) => sum + n, 0) !== installer.size) throw new Error("Bad block coverage");
  } catch (cause) {
    throw new Error("Invalid installer blockmap", { cause });
  }
  return { installer, blockmap, metadata };
}

// Include staged, unstaged and untracked inputs. A dirty build remains usable locally,
// but its base commit alone cannot prove which code shipped. Never put file contents in a receipt.
export function captureSource(root) {
  const git = (...args) => execFileSync("git", ["--no-optional-locks", ...args],
    { cwd: root, windowsHide: true, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  if (git("rev-parse", "--show-prefix").trim()) throw new Error("Run from the checkout root");
  const [commit, tree] = git("rev-parse", "HEAD", "HEAD^{tree}").trim().split(/\r?\n/);
  const rows = git("status", "--porcelain=v1", "-z", "--no-renames", "--untracked-files=all").split("\0").filter(Boolean).sort();
  const snapshot = createHash("sha256").update(commit);
  for (const row of rows) {
    const path = join(root, row.slice(3));
    snapshot.update(row).update("\0");
    if (existsSync(path)) {
      if (!lstatSync(path).isFile()) throw new Error("Resolve non-file changes before building");
      snapshot.update(hash(readFileSync(path)));
    }
  }
  return { commit, tree, dirty: rows.length > 0, changes: rows.length, snapshot: snapshot.digest("hex"),
    lockfile: hash(readFileSync(join(root, "pnpm-lock.yaml"))) };
}

function stamp() {
  const version = checkVersion(json("package.json").version);
  const pnpm = process.env.npm_config_user_agent?.match(/^pnpm\/([^ ]+)/)?.[1];
  if (!pnpm) throw new Error("Run via pnpm package:win to record the build toolchain");
  const tools = { platform: process.platform, arch: process.arch, os: release(), node: process.versions.node,
    pnpm, electron: require("electron/package.json").version, builder: require("electron-builder/package.json").version };
  return { version, source: captureSource(process.cwd()), tools };
}

export function createReceipt(before, after, artifacts, startedAt) {
  if (!isDeepStrictEqual(before, after)) throw new Error("Source or environment changed during the build");
  return { schema: 1, ...before, startedAt, completedAt: new Date().toISOString(), artifacts,
    status: before.source.dirty ? "local" : "candidate" };
}

function sums(artifacts) {
  return Object.values(artifacts).map(({ file, sha256 }) => `${sha256}  ${file}\n`).join("");
}

export function writeReceipt(dir, record) {
  writeFileSync(join(dir, "SHA256SUMS.txt"), sums(record.artifacts), { flag: "wx" });
  writeFileSync(join(dir, "release-receipt.json"), JSON.stringify(record, null, 2) + "\n", { flag: "wx" });
}

export async function verifyRelease(dir, version, { versionOf = installerVersion, published = history,
  current = () => ({ version: json("package.json").version, source: captureSource(process.cwd()) }) } = {}) {
  const artifacts = await checkArtifacts(dir, version, versionOf);
  const pin = published[version];
  if (pin) {
    for (const [kind, entry] of Object.entries(artifacts)) {
      if (pin[kind] !== entry.sha256) throw new Error("Artifacts differ from the published version " + version);
    }
    // Historical hashes identify bytes. Do not invent a build commit from the tag.
    return { status: "published", version, artifacts };
  }
  const record = json(join(dir, "release-receipt.json"));
  if (record.version !== version || record.schema !== 1 || !isDeepStrictEqual(record.artifacts, artifacts) ||
      readFileSync(join(dir, "SHA256SUMS.txt"), "utf8").replaceAll("\r\n", "\n") !== sums(artifacts)) {
    throw new Error("Recorded artifacts do not match these files");
  }
  if (record.source?.dirty || record.status !== "candidate") throw new Error("Cannot approve an uncommitted build");
  const here = current();
  if (here.version !== version || !isDeepStrictEqual(record.source, here.source)) throw new Error("Release source does not match this checkout");
  const tools = record.tools;
  if (tools?.platform !== "win32" || tools.arch !== "x64" ||
      !["os", "node", "pnpm", "electron", "builder"].every(k => typeof tools[k] === "string" && tools[k].length) ||
      !(Date.parse(record.startedAt) <= Date.parse(record.completedAt))) throw new Error("Missing Windows build environment");
  return record;
}

async function build() {
  if (process.platform !== "win32" || process.arch !== "x64") throw new Error("Use the Windows x64 build host");
  const start = stamp();
  const { version } = start;
  if (history[version]) throw new Error("Bump the version first. This installer has already shipped.");
  const destination = join("release", "windows-" + version);
  if (!start.source.dirty && existsSync(destination)) throw new Error("Refusing to overwrite " + destination);
  const startedAt = new Date().toISOString();
  const run = (...args) => execFileSync(process.execPath, args, { stdio: "inherit", windowsHide: true });
  checkWindowsIcons();
  run(process.env.npm_execpath, "run", "package:prepare");
  checkWebIcons("dist");
  run("scripts/prepare-node-runtime.mjs");
  run(process.env.npm_execpath, "run", "build:cua:win");
  // An empty output directory prevents reusing a previous build's installer, blockmap or feed.
  mkdirSync("release", { recursive: true });
  const stage = mkdtempSync(join("release", ".building-" + version + "-"));
  run(require.resolve("electron-builder/cli.js"), "--win", "--publish", "never", "--config.directories.output=" + resolve(stage));
  const artifacts = await checkArtifacts(stage, version);
  const unpacked = join(stage, "win-unpacked");
  checkWebIcons(join(unpacked, "resources", "ui"));
  checkEmbeddedIcons(join(unpacked, "CustomBot.exe"), join(stage, artifacts.installer.file));
  const record = createReceipt(start, stamp(), artifacts, startedAt);
  writeReceipt(stage, record);
  if (record.status === "candidate") await verifyRelease(stage, version);
  const folder = record.status === "local" ? join("release", `local-${version}-${stage.slice(-6)}`) : destination;
  renameSync(stage, folder);
  console.log(`Windows ${version} (${record.status}): ${folder}`);
}

async function main([command, dir, requestedVersion, ...extra]) {
  if (command === "build" && dir === undefined) return build();
  if (command === "verify" && dir && !extra.length) {
    const report = await verifyRelease(resolve(dir), requestedVersion ?? json("package.json").version);
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  if (command === "source" && !dir) {
    console.log(JSON.stringify(captureSource(process.cwd()), null, 2));
    return;
  }
  throw new Error("Use pnpm package:win, node scripts/windows-release.mjs source or node scripts/windows-release.mjs verify <folder> [version]");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
