import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { syncPhoneProtocol } from "./sync-phone-protocol.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
let repo;
let script;
beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), "omb-phone-protocol-source-"));
  for (const file of ["packages/phone-protocol/package.json", "packages/phone-protocol/src", "companion/src/e2e/vectors/v1.json", "shared/app-frame/app-host.html", "scripts/sync-phone-protocol.mjs"]) {
    const target = join(repo, file);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(join(ROOT, file), target, { recursive: true });
  }
  git("init", "--quiet");
  git("add", ".");
  git("-c", "user.name=Protocol fixture", "-c", "user.email=fixture@example.invalid", "-c", "commit.gpgsign=false", "commit", "-qm", "Fixture sources");
  script = join(repo, "scripts", "sync-phone-protocol.mjs");
});
afterAll(() => { if (repo) rmSync(repo, { recursive: true, force: true }); });
const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();
const blob = (path) => execFileSync("git", ["cat-file", "blob", `HEAD:${path}`], { cwd: repo });

const made = [];
const scratch = () => {
  const dir = mkdtempSync(join(tmpdir(), "omb-phone-protocol-sync-"));
  made.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tree(dir) {
  const files = {};
  const walk = (at) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const path = join(at, entry.name);
      if (entry.isDirectory()) walk(path);
      else files[relative(dir, path).split("\\").join("/")] = readFileSync(path).toString("base64");
    }
  };
  walk(dir);
  return files;
}

describe("sync-phone-protocol", () => {
  it("copies the package's sources but the avatar engine's DOM mount, the wire vectors and the app host page from HEAD, and names the commit", () => {
    const out = join(scratch(), "protocol");
    execFileSync(process.execPath, [script, "--out", out], { cwd: repo, stdio: "pipe" });

    const head = git("rev-parse", "HEAD");
    expect(readFileSync(join(out, "SOURCE"), "utf8")).toBe(`${head}\n`);
    const sources = git("ls-tree", "-r", "--name-only", "HEAD", "--", "packages/phone-protocol/src").split("\n")
      .filter((path) => !path.endsWith(".test.ts") && !path.includes("/open-bot-avatar/dom/"));
    for (const name of [
      "wire", "responses", "pairing-code", "app-rpc", "cursor-face-data", "failed-turn", "mention-boundary", "upload-limits",
      "markdown-plain-paths", "bot-limit", "codex-usage-limit", "cloud-hints", "waits",
      "phone-jobs", "phone-secret-envelope", "live-call", "cron-label", "plain-time-zone",
    ]) {
      expect(sources).toContain(`packages/phone-protocol/src/${name}.ts`);
    }
    expect(sources).toContain("packages/phone-protocol/src/open-bot-avatar/LICENSE");
    expect(sources).toContain("packages/phone-protocol/src/open-bot-avatar/render.ts");
    expect(Object.keys(tree(out)).sort()).toEqual([
      "SOURCE", "app-host.html", "package.json", "vectors/v1.json",
      ...sources.map((path) => path.slice("packages/phone-protocol/".length)),
    ].sort());
    for (const path of sources) expect(readFileSync(join(out, path.slice("packages/phone-protocol/".length)))).toEqual(blob(path));
    expect(readFileSync(join(out, "vectors/v1.json"))).toEqual(blob("companion/src/e2e/vectors/v1.json"));
    expect(readFileSync(join(out, "app-host.html"))).toEqual(blob("shared/app-frame/app-host.html"));
    expect(readFileSync(join(out, "package.json"))).toEqual(blob("packages/phone-protocol/package.json"));
  });

  it("gives the same bytes on every run, and replaces a stale or hand-edited copy", () => {
    const first = join(scratch(), "a");
    const second = join(scratch(), "b");
    syncPhoneProtocol(first, "HEAD", repo);
    syncPhoneProtocol(second, "HEAD", repo);
    const expected = tree(first);
    expect(tree(second)).toEqual(expected);

    writeFileSync(join(second, "src", "wire.ts"), "export type Edited = true;\n");
    writeFileSync(join(second, "src", "removed-upstream.ts"), "export {};\n");
    writeFileSync(join(second, "SOURCE"), "0000000000000000000000000000000000000000\n");
    syncPhoneProtocol(second, "HEAD", repo);
    expect(tree(second)).toEqual(expected);
  });

  it("refuses a directory it did not make and leaves it alone", () => {
    const out = scratch();
    writeFileSync(join(out, "notes.txt"), "mine\n");
    mkdirSync(join(out, "src"));
    writeFileSync(join(out, "src", "keep.ts"), "export {};\n");
    expect(() => syncPhoneProtocol(out, "HEAD", repo)).toThrow(/has no SOURCE/);
    expect(tree(out)).toEqual({ "notes.txt": Buffer.from("mine\n").toString("base64"), "src/keep.ts": Buffer.from("export {};\n").toString("base64") });
  });

  it("refuses a ref that is not a commit, or reads as an option", () => {
    const out = join(scratch(), "protocol");
    expect(() => syncPhoneProtocol(out, "--output=/tmp/x", repo)).toThrow(/not a commit/);
    expect(() => syncPhoneProtocol(out, "no-such-ref-anywhere", repo)).toThrow();
    expect(existsSync(out)).toBe(false);
  });
});
