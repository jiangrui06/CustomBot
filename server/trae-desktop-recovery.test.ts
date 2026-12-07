import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, expect, it, vi } from "vitest";
const f = vi.hoisted(() => ({ loading: false, text: "", close: vi.fn(), connect: vi.fn() }));
vi.mock("playwright-core", () => ({ chromium: { connectOverCDP: f.connect } }));
import { acquireTraeDesktop, readTraeTask } from "./trae-desktop-state.ts";
import { inspectTraeTask, recoverTraeTask } from "./trae-desktop-recovery.ts";
const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); vi.clearAllMocks(); });
function fixture() {
  const root = mkdtempSync(join(tmpdir(), "trae-recovery-")); roots.push(root);
  const lease = acquireTraeDesktop(root, "original", { cwd: "C:/project", title: "project" }); lease.dispatched(); lease.release(false);
  writeFileSync(join(root, "endpoint.json"), JSON.stringify({ port: 12345, pid: process.pid }));
  f.loading = false; f.text = "result [CUSTOMBOT_DONE:original]";
  const page = { url: () => "file:///workbench.html", title: async () => "project", locator: (selector: string) => ({ count: async () => selector.includes("loading") ? Number(f.loading) : 1, last: () => ({ innerText: async () => f.text }) }) };
  f.connect.mockResolvedValue({ contexts: () => [{ pages: () => [page] }], close: f.close });
  return root;
}
it("observes matching replies without releasing; explicit confirmation rereads and archives", async () => {
  const root = fixture(); const state = await inspectTraeTask(root);
  expect(state).toMatchObject({ reason: "matched-result", recoverable: true, answer: "result" });
  expect(readTraeTask(root)).not.toBeNull();
  await recoverTraeTask(root, state.task!.revision);
  expect(readTraeTask(root)).toBeNull(); expect(f.close).toHaveBeenCalledTimes(2);
});
it("refuses running tasks, previous-round replies and missing endpoint evidence", async () => {
  const root = fixture(); const revision = readTraeTask(root)!.revision;
  f.loading = true; await expect(recoverTraeTask(root, revision)).rejects.toThrow();
  f.loading = false; f.text = "old [CUSTOMBOT_DONE:previous]";
  await expect(recoverTraeTask(root, revision)).rejects.toThrow();
  rmSync(join(root, "endpoint.json"));
  expect(await inspectTraeTask(root)).toMatchObject({ recoverable: false });
  expect(readTraeTask(root)?.task).toBe("original");
});
