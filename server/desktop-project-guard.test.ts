import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { desktopProjectBlocker } from "./desktop-project-guard.ts";
import { acquireTraeDesktop, confirmTraeRecovery, readTraeTask } from "./trae-desktop-state.ts";
import { claimProjectFolder } from "./project-folder-lease.ts";
import { TurnResources } from "./turn-resources.ts";
const roots: string[] = [];
afterEach(() => { for (const p of roots.splice(0)) rmSync(p, { recursive: true, force: true }); });
function fixture() {
  const base = mkdtempSync(join(tmpdir(), "desktop-project-")); roots.push(base);
  const project = join(base, "project"), root = join(base, "0123456789abcdef");
  mkdirSync(project); mkdirSync(root); return { base, project, root };
}
it("keeps other providers waiting after cancellation and a fresh service, until explicit recovery", async () => {
  const { base, project, root } = fixture();
  const lease = acquireTraeDesktop(root, "native", { cwd: project, title: "project" }); lease.dispatched(); lease.release(false);
  const check = (folder: string) => desktopProjectBlocker(folder, base);
  expect(check(project)).toContain("停止等待");
  expect(check(join(project, "child"))).toBeTruthy(); expect(check(base)).toBeTruthy();
  expect(check(join(base, "other"))).toBeUndefined();
  let ran = false;
  const wait = claimProjectFolder(new TurnResources(), { threadId: "codex", generation: "new-service" }, project, () => true, undefined, check).then(() => { ran = true; });
  await new Promise(r => setTimeout(r, 120)); expect(ran).toBe(false);
  confirmTraeRecovery(root, readTraeTask(root)!.revision, { kind: "matched-result", answer: "confirmed" });
  await wait; expect(ran).toBe(true);
});
it("refuses corrupt records and conservatively holds legacy tasks with no project", () => {
  const { base, project, root } = fixture();
  writeFileSync(join(root, "active.json"), "{"); expect(() => desktopProjectBlocker(project, base)).toThrow("未启动");
  writeFileSync(join(root, "active.json"), JSON.stringify({ task: "legacy", pid: 1, phase: "uncertain" }));
  expect(desktopProjectBlocker(project, base)).toContain("缺少项目");
});
