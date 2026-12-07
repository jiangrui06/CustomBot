import { mkdtempSync, readFileSync, rmSync, existsSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { acquireTraeDesktop, canClearTraeDraft, traeCompletion, readTraeEndpoint, traeWorkspace, readTraeTask, confirmTraeRecovery, pendingTraeTasks } from "./trae-desktop-state.ts";
const roots: string[] = [];
const root = () => { const p = mkdtempSync(join(tmpdir(), "trae-state-test-")); roots.push(p); return p; };
it("finds original tasks independently of installed software and preserves corrupt records",()=>{
 const base=root(),one=join(base,'a'.repeat(16)),two=join(base,'b'.repeat(16));
 const first=acquireTraeDesktop(one,'original',{cwd:'C:/project',title:'project',executable:'C:/removed/Trae.exe'});first.dispatched();first.release(false);
 acquireTraeDesktop(two,'other');writeFileSync(join(two,'active.json'),'broken');
 const pending=pendingTraeTasks(base);expect(pending).toHaveLength(2);expect(pending.find(p=>p.targetId==='a'.repeat(16))?.task?.executable).toBe('C:/removed/Trae.exe');expect(pending.find(p=>p.targetId==='b'.repeat(16))?.error).toBeTruthy();
 expect(readTraeTask(one)?.task).toBe('original');expect(readFileSync(join(two,'active.json'),'utf8')).toBe('broken');
});
it("OS releases the mutation transaction when its owner crashes", async () => {
  const p = root();
  const child = spawn(process.execPath, ["-e", "const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync(process.argv[1]);db.exec('CREATE TABLE IF NOT EXISTS mutex(id INTEGER PRIMARY KEY); BEGIN IMMEDIATE');console.log('held');setInterval(()=>{},1000);", join(p, "state-mutation.db")], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  try {
    await new Promise<void>((resolve, reject) => { child.once("error", reject); child.stdout.once("data", () => resolve()); child.once("exit", code => reject(Error(`child exited ${code}`))); });
    const exited = new Promise<void>(resolve => child.once("exit", () => resolve())); child.kill(); await exited;
    const lease = acquireTraeDesktop(p, "after-crash"); expect(readTraeTask(p)?.task).toBe("after-crash"); lease.release(false);
  } finally { child.kill(); }
});
it("does not delete an unidentified legacy gate", () => {
  const p = root(); writeFileSync(join(p, "state-mutation.lock"), "");
  expect(() => acquireTraeDesktop(p, "new")).toThrow("旧版状态锁"); expect(existsSync(join(p, "state-mutation.lock"))).toBe(true);
});
it("refuses active and stale recovery; keeps a receipt before allowing another task", () => {
  const p = root(); const lease = acquireTraeDesktop(p, "one", { cwd: "C:/project", title: "project" });
  const initial = readTraeTask(p)!;
  expect(() => confirmTraeRecovery(p, initial.revision, { kind: "matched-result", answer: "OK" })).toThrow();
  lease.dispatched(); lease.release(false);
  expect(() => confirmTraeRecovery(p, initial.revision, { kind: "matched-result" })).toThrow();
  const pending = readTraeTask(p)!;
  confirmTraeRecovery(p, pending.revision, { kind: "matched-result", answer: "original answer" });
  expect(JSON.parse(readFileSync(join(p, "recovery-one.json"), "utf8"))).toMatchObject({ cwd: "C:/project", evidence: { answer: "original answer" } });
  const next = acquireTraeDesktop(p, "two");
  expect(() => confirmTraeRecovery(p, pending.revision, { kind: "matched-result" })).toThrow();
  lease.release(false); expect(readTraeTask(p)?.task).toBe("two"); next.release(false);
});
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
