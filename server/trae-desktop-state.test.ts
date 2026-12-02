import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { acquireTraeDesktop, canClearTraeDraft, traeCompletion, readTraeEndpoint, traeWorkspace } from "./trae-desktop-state.ts";
const roots: string[] = [];
const root = () => { const p = mkdtempSync(join(tmpdir(), "trae-state-test-")); roots.push(p); return p; };
afterEach(() => roots.splice(0).forEach(p => rmSync(p, { recursive: true, force: true })));
it("excludes concurrent adapters and releases a completed turn", () => {
  const p = root(); const lease = acquireTraeDesktop(p, "one");
  expect(() => acquireTraeDesktop(p, "two")).toThrow();
  lease.dispatched(); lease.release(true);
  expect(existsSync(join(p, "active.json"))).toBe(false);
  acquireTraeDesktop(p, "two").release(false);
});
it("preserves uncertain delivery across process restarts instead of retrying", () => {
  const p = root(); const lease = acquireTraeDesktop(p, "one"); lease.dispatched(); lease.release(false);
  expect(JSON.parse(readFileSync(join(p, "active.json"), "utf8")).phase).toBe("uncertain");
  expect(() => acquireTraeDesktop(p, "two")).toThrow();
});
it("rejects stale replies, empty replies and unfinished tasks", () => {
  expect(traeCompletion("old [CUSTOMBOT_DONE:old]", "new", false)).toBeNull();
  expect(traeCompletion("done [CUSTOMBOT_DONE:new]", "new", true)).toBeNull();
  expect(traeCompletion("[CUSTOMBOT_DONE:new]", "new", false)).toBeNull();
  expect(traeCompletion("OK [CUSTOMBOT_DONE:new]", "new", false)).toBe("OK");
});
it("does not attach to missing endpoint metadata", () => expect(readTraeEndpoint(join(root(), "missing"))).toBeNull());
it("cleans only the exact owned unsent draft, preserving edits and uncertain sends", () => {
  expect(canClearTraeDraft("task", "task", 1, false)).toBe(true);
  expect(canClearTraeDraft("task", "task with user edits", 1, false)).toBe(false);
  expect(canClearTraeDraft("task", "task", 1, true)).toBe(false);
  expect(canClearTraeDraft("task", "task", 2, false)).toBe(false);
  expect(canClearTraeDraft("", "", 1, false)).toBe(false);
});
it("reuses a project workspace and isolates different projects", () => {
  const p = root();
  const first = traeWorkspace(p, "C:/Projects/one");
  expect(traeWorkspace(p, "C:/Projects/one")).toEqual(first);
  expect(traeWorkspace(p, "C:/Projects/two").file).not.toBe(first.file);
  expect(JSON.parse(readFileSync(first.file, "utf8")).folders).toEqual([{ path: "C:/Projects/one" }]);
});
