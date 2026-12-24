import { spawnSync, execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

import { removeTempDir } from "../server/testing/cleanup.ts";
import { checksFor, pushedCommits } from "./pre-push-check.mjs";

const names = (files: string[]) => checksFor(files).map((check: { name: string }) => check.name);
const guards = (files: string[]) => checksFor(files).find((check: { name: string }) => check.name === "source guards")?.guards ?? [];

describe("what a push's changed files call for", () => {
  it("lints only the changed code", () => {
    const [lint] = checksFor(["server/a.ts", "docs/a.md", "src/b.tsx", "electron/c.mjs"]);
    expect(lint.command).toBe(process.execPath);
    expect(lint.args).toEqual(["node_modules/oxlint/bin/oxlint", "--deny-warnings", "--", "server/a.ts", "src/b.tsx", "electron/c.mjs"]);
  });

  it("checks nothing for docs alone", () => {
    expect(names(["README.md", "docs/ci.md"])).toEqual([]);
  });

  it("checks the catalogs only when one changed", () => {
    expect(names(["src/locales/de.json"])).toContain("locale catalogs");
    expect(names(["server/a.ts"])).not.toContain("locale catalogs");
  });

  it("runs a guard only when a source it reads changed", () => {
    expect(guards(["server/index.ts"])).toEqual(["scripts/testing/file-size-ratchet.test.ts", "src/locales/vocabulary.test.ts"]);
    expect(guards(["scripts/release-ci.mjs"])).toEqual(["scripts/testing/file-size-ratchet.test.ts"]);
    expect(guards(["src/locales/en.json"])).toEqual(["src/locales/vocabulary.test.ts"]);
    expect(guards(["server/a.test.ts", "server/testing/fake.ts"])).toEqual([]);
  });

  it("reads the pushed commits, and a deleted branch sends none", () => {
    const sha = "a".repeat(40);
    expect(pushedCommits(`refs/heads/x ${sha} refs/heads/x ${"0".repeat(40)}\n`)).toEqual([sha]);
    expect(pushedCommits(`(delete) ${"0".repeat(40)} refs/heads/x ${sha}\n`)).toEqual([]);
    expect(pushedCommits("")).toEqual([]);
  });
});

describe("the hook in a temporary Git repository", () => {
  const dirs: string[] = [];
  afterAll(async () => { for (const dir of dirs) await removeTempDir(dir); });

  function checkout() {
    const dir = mkdtempSync(join(tmpdir(), "omb push 验收-"));
    dirs.push(dir);
    const repo = (...args: string[]) => execFileSync("git", [
      "-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgSign=false",
      "-c", "core.hooksPath=hooks", ...args,
    ], { cwd: dir, encoding: "utf8" }).trim();
    repo("init", "-q");
    repo("commit", "-q", "--allow-empty", "-m", "start");
    repo("update-ref", "refs/remotes/origin/main", "HEAD");
    repo("init", "--bare", "-q", "remote.git");
    mkdirSync(join(dir, "hooks"));
    const hook = join(dir, "hooks", "pre-push");
    copyFileSync(fileURLToPath(new URL("./git-hooks/pre-push", import.meta.url)), hook);
    chmodSync(hook, 0o755);
    const push = (skip = false) => spawnSync("git", [
      "-c", "core.hooksPath=hooks", "push", "./remote.git", "HEAD:refs/heads/main",
    ], { cwd: dir, encoding: "utf8", timeout: 40_000, env: { ...process.env, OMB_SKIP_HOOKS: skip ? "1" : "" } });
    return { dir, repo, push };
  }

  it("lets a push without dependencies go and says CI will check it", () => {
    const run = checkout().push();
    expect(run.status).toBe(0);
    expect(run.stdout + run.stderr).toContain("no dependencies in this checkout");
  });

  it("stays out of the way when skipped", () => {
    const run = checkout().push(true);
    expect(run.status).toBe(0);
    expect(run.stdout + run.stderr).toContain("skipped");
  });

  it("runs the installed CLIs without shell shims and blocks both kinds of bad push", () => {
    const { dir, repo, push } = checkout();
    const links: string[] = [];
    try {
      mkdirSync(join(dir, "node_modules"));
      for (const name of ["oxlint", "vitest"]) {
        const link = join(dir, "node_modules", name);
        symlinkSync(fileURLToPath(new URL(`../node_modules/${name}`, import.meta.url)), link, "junction");
        links.push(link);
      }
      mkdirSync(join(dir, "scripts/testing"), { recursive: true });
      for (const file of ["pre-push-check.mjs", "testing/file-size-ratchet.test.ts"]) {
        copyFileSync(fileURLToPath(new URL(file, import.meta.url)), join(dir, "scripts", file));
      }
      const file = "scripts/cli & 测试.mjs";
      const commit = (content: string) => {
        writeFileSync(join(dir, file), content);
        repo("add", "--", file);
        repo("commit", "-q", "-m", "fixture");
      };
      const remoteHead = () => repo("--git-dir=remote.git", "rev-parse", "refs/heads/main");
      commit("export const ok = true;\n");
      const good = push();
      expect(good.status, good.stderr).toBe(0);
      expect(good.stdout + good.stderr).toContain("1 changed file(s) checked");
      expect(good.stdout + good.stderr).not.toMatch(/ENOENT|CI will check/);
      const accepted = repo("rev-parse", "HEAD");
      expect(remoteHead()).toBe(accepted);
      for (const [name, content] of [["lint", "const = ;\n"], ["source guards", "export const ok = true;\n" + "// line\n".repeat(1000)]]) {
        commit(content);
        const bad = push();
        expect(bad.status, bad.stderr).toBe(1);
        expect(bad.stdout + bad.stderr).toContain(`pre-push: ${name} failed`);
        expect(remoteHead()).toBe(accepted);
      }
    } finally {
      for (const link of links) unlinkSync(link);
    }
  }, 100_000);
});
