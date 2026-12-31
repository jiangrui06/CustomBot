import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { checkArtifacts, checkVersion, createReceipt, verifyRelease, writeReceipt } from "./windows-release.mjs";
import { checkWebIcons, checkWindowsIcons } from "./windows-icons.mjs";

test("desktop, installed shortcuts, tray and web icons follow the selected SVG", () => {
  checkWindowsIcons();
});

test("a stale UI icon cannot be released even when present and correctly named", t => {
  const ui = mkdtempSync(join(tmpdir(), "custombot-icons-"));
  t.after(() => rmSync(ui, { recursive: true, force: true }));
  const files = ["app-icon.svg", "app-icon-192.png", "app-icon-512.png", "apple-touch-icon.png", "manifest.webmanifest"];
  for (const file of files) writeFileSync(join(ui, file), readFileSync(join("public", file)));
  checkWebIcons(ui);
  writeFileSync(join(ui, "app-icon-192.png"), readFileSync(join("public", "apple-touch-icon.png")));
  assert.throws(() => checkWebIcons(ui), /Stale UI asset: .*app-icon-192/);
});

const version = "0.8.2";
const source = { commit: "a".repeat(40), tree: "b".repeat(40), dirty: false, changes: 0, snapshot: "e".repeat(64), lockfile: "f".repeat(64) };
const tools = { platform: "win32", arch: "x64", os: "10.0.0", node: "24.20.0", electron: "43.7.9", builder: "26.15.3", pnpm: "10.33.0" };
const stamp = { version, source, tools };
const exeName = `CustomBot-${version}-setup.exe`;
const bytes = Buffer.from("metadata test only");
const sha512 = createHash("sha512").update(bytes).digest("base64");
const versionOf = () => version;
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "custombot-release-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const put = (name, data) => writeFileSync(join(dir, name), data);
  const file = { url: exeName, sha512, size: bytes.length };
  const feed = { version, path: exeName, sha512, files: [file] };
  const setFeed = value => put("latest.yml", JSON.stringify(value));
  put(exeName, bytes);
  put(exeName + ".blockmap", gzipSync(JSON.stringify({ version: "2", files: [{ name: "file", offset: 0, sizes: [bytes.length], checksums: ["x"] }] })));
  setFeed(feed);
  const artifacts = () => checkArtifacts(dir, version, versionOf);
  const receipt = async () => createReceipt(stamp, stamp, await artifacts(), new Date(0).toISOString());
  return { dir, put, file, feed, setFeed, artifacts, receipt };
}

test("a receipt binds the exact build and three updater files without overwriting an existing record", async t => {
  const { dir, receipt } = fixture(t);
  const record = await receipt();
  writeReceipt(dir, record);
  assert.throws(() => writeReceipt(dir, record), /exist/i);
  const verified = await verifyRelease(dir, version, { versionOf, current: () => stamp });
  assert.equal(verified.source.commit, source.commit);
  assert.equal(verified.tools.pnpm, tools.pnpm);
  assert.equal(verified.artifacts.installer.size, bytes.length);
  assert.match(readFileSync(join(dir, "SHA256SUMS.txt"), "utf8"), /latest\.yml/);
  assert.equal(verified.artifacts.installer.sha512, sha512);
  assert.equal(verified.artifacts.blockmap.sha256.length, 64);
});

test("uncommitted builds stay local and any drift invalidates the build", async t => {
  const { artifacts, dir } = fixture(t);
  const changed = { ...stamp, source: { ...source, dirty: true, changes: 1 } };
  const files = await artifacts();
  const start = new Date(0).toISOString();
  for (const other of [changed, { ...stamp, version: "0.8.3" }, { ...stamp, tools: { ...tools, pnpm: "10.34.0" } }]) {
    assert.throws(() => createReceipt(stamp, other, files, start), /changed/);
  }
  const draft = createReceipt(changed, changed, files, start);
  assert.equal(draft.status, "local");
  writeReceipt(dir, draft);
  await assert.rejects(verifyRelease(dir, version, { versionOf, current: () => changed }), /uncommitted/);
});

test("a matching filename cannot stand in for build evidence or a version resource", async t => {
  const { dir, receipt, put } = fixture(t);
  await assert.rejects(verifyRelease(dir, version, { versionOf, current: () => stamp }), /receipt/);
  await assert.rejects(checkArtifacts(dir, version, () => "0.8.1"), /version/i);
  const valid = await receipt();
  writeReceipt(dir, valid);
  await assert.rejects(verifyRelease(dir, version, { versionOf, current: () => ({ ...stamp, source: { ...source, commit: "c".repeat(40) } }) }), /source/);
  put("release-receipt.json", JSON.stringify({ ...valid, tools: {} }));
  await assert.rejects(verifyRelease(dir, version, { versionOf, current: () => stamp }), /environment/);
  put("release-receipt.json", JSON.stringify(valid));
  put("latest.yml", readFileSync(join(dir, "latest.yml"), "utf8") + "\n");
  await assert.rejects(verifyRelease(dir, version, { versionOf, current: () => stamp }), /artifacts/);
});

test("rejects stale versions, duplicate, wrong, missing and contradictory update metadata", async t => {
  const { feed, file, setFeed, artifacts, put } = fixture(t);
  for (const patch of [{ version: "0.8.1" }, { path: "../" + exeName }, { sha512: "wrong" }, { files: [] },
    { files: [file, file] }, { files: [{ ...file, url: "other.exe" }] }, { files: [{ ...file, size: 0 }] },
    { files: [{ ...file, sha512: "other" }] }]) {
    setFeed({ ...feed, ...patch });
    await assert.rejects(artifacts(), /metadata/);
  }
  setFeed(feed);
  put(exeName, Buffer.from("changed file bytes"));
  await assert.rejects(artifacts(), /metadata/);
  put(exeName, bytes);
  put(exeName + ".blockmap", "not compressed");
  await assert.rejects(artifacts(), /blockmap/);
  put(exeName + ".blockmap", gzipSync(JSON.stringify({version: "2", files: [{name:"file",offset:0,sizes:[1],checksums:["x"]}]})));
  await assert.rejects(artifacts(), /blockmap/);
});

test("published version pins are independent of the local checkout and cannot be substituted", async t => {
  const { dir, artifacts } = fixture(t);
  const files = await artifacts();
  const published = { [version]: { installer: files.installer.sha256, blockmap: files.blockmap.sha256, metadata: files.metadata.sha256 } };
  const result = await verifyRelease(dir, version, { published, versionOf });
  assert.equal(result.status, "published");
  published[version].installer = "0".repeat(64);
  await assert.rejects(verifyRelease(dir, version, { published, versionOf }), /published/);
  assert.equal(existsSync(join(dir, "release-receipt.json")), false);
});

test("a version cannot select another folder or an unpublished channel", () => {
  for (const input of ["", "v0.1.5", "0.1.5/..", "0.1.6-alpha", "01.2.3", undefined]) assert.throws(() => checkVersion(input));
  assert.equal(checkVersion(version), version);
});
