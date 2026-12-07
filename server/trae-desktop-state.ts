import { existsSync, mkdirSync, readFileSync, realpathSync, unlinkSync, writeFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { writeFileAtomic } from "./atomic.ts";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { homedir } from "node:os";

export function traeDesktopRoot(exe: string) {
  const key = createHash("sha256").update(realpathSync(exe).toLowerCase()).digest("hex").slice(0, 16);
  return join(traeDesktopBase(), key);
}
export function traeDesktopBase() { return join(process.env.LOCALAPPDATA || homedir(), "CustomBot", "trae-desktop"); }
export function processAlive(pid: number): boolean {
  try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code !== "ESRCH"; }
}
export function readTraeTask(root: string) {
  const file = join(root, "active.json");
  if (!existsSync(file)) return null;
  const raw = readFileSync(file, "utf8");
  const record = JSON.parse(raw) as { task: string; pid: number; phase: string; updatedAt: string; cwd?: string; title?: string; executable?: string };
  if (!record.task || !Number.isInteger(record.pid) || record.pid < 1 || !["preparing", "dispatched", "uncertain"].includes(record.phase)) throw Error("Trae 状态记录不完整；保留占用，请检查原任务。");
  return { ...record, revision: createHash("sha256").update(raw).digest("hex") };
}
// SQLite's OS-backed lock is released after a process crash. No stale-file deletion race.
// JSON remains the inspectable protocol; each replacement is atomic and flushed.
function mutate<T>(root: string, action: () => T): T {
  mkdirSync(root, { recursive: true });
  if (existsSync(join(root, "state-mutation.lock"))) throw Error("发现旧版状态锁；请保留现场并检查旧适配器，不会自动删除不明锁。");
  const db = new DatabaseSync(join(root, "state-mutation.db"), { timeout: 5000 });
  let begun = false;
  try {
    db.exec("CREATE TABLE IF NOT EXISTS mutex(id INTEGER PRIMARY KEY)");
    db.exec("BEGIN IMMEDIATE"); begun = true;
    const value = action(); db.exec("COMMIT"); begun = false; return value;
  } finally { try { if (begun) db.exec("ROLLBACK"); } finally { db.close(); } }
}
export function confirmTraeRecovery(root: string, revision: string, evidence: { kind: "matched-result" | "desktop-exited"; answer?: string }) {
  return mutate(root, () => {
    const current = readTraeTask(root);
    if (!current || current.revision !== revision) throw Error("原任务状态已变化，请重新检查。");
    if (current.phase !== "uncertain" && processAlive(current.pid)) throw Error("适配器仍在等待原任务，请先停止等待。");
    const receipt = { ...current, evidence, recoveredAt: new Date().toISOString() };
    // Evidence is durable before freeing the slot; no prompt is sent by recovery.
    writeFileAtomic(join(root, `recovery-${current.task.replace(/[^a-zA-Z0-9-]/g, "_")}.json`), JSON.stringify(receipt), { mode: 0o600 });
    unlinkSync(join(root, "active.json"));
    return receipt;
  });
}

/** Stable per-project identity; the caller supplies the canonical real path. */
export function traeWorkspace(root: string, cwd: string) {
  const key = createHash("sha256").update(process.platform === "win32" ? cwd.toLowerCase() : cwd).digest("hex").slice(0, 20);
  const title = `CustomBot-Project-${key}`;
  const file = join(root, title + ".code-workspace");
  mkdirSync(root, { recursive: true });
  if (!existsSync(file)) writeFileSync(file, JSON.stringify({ folders: [{ path: cwd }], settings: {} }), { flag: "wx" });
  return { title, file };
}

/** One lease across all CustomBot profiles/processes using the same desktop. Never replay an uncertain dispatch. */
export function acquireTraeDesktop(root: string, task: string, project?: { cwd: string; title: string; executable?: string }) {
  mkdirSync(root, { recursive: true });
  const lock = join(root, "active.json");
  const save = (phase: string) => writeFileAtomic(lock, JSON.stringify({ task, pid: process.pid, phase, ...project, updatedAt: new Date().toISOString() }), { mode: 0o600 });
  mutate(root, () => {
    if (existsSync(lock)) throw new Error(`Trae 桌面已有任务或上次执行结果未确认。请到 AI → 特殊桌面连接 → 检查原任务恢复；状态记录：${lock}`);
    save("preparing");
  });
  let sent = false;
  return {
    dispatched() { mutate(root, () => { if (readTraeTask(root)?.task !== task) throw Error("原任务状态已变化，未派发。"); sent = true; save("dispatched"); }); },
    release(completed: boolean) {
      mutate(root, () => {
        if (readTraeTask(root)?.task !== task) return;
        if (completed || !sent) unlinkSync(lock);
        else save("uncertain");
      });
    },
  };
}

/** Recovery starts from pending tasks, never from the first currently installed app. */
export function pendingTraeTasks(base = traeDesktopBase()) {
  if (!existsSync(base)) return [];
  const dirs = readdirSync(base, {withFileTypes:true}).filter(d=>d.isDirectory()&&!d.isSymbolicLink()&&/^[a-f0-9]{16}$/.test(d.name));
  if(dirs.length>256)throw Error("Too many recovery records; inspect the state directory / 恢复记录过多，请检查状态目录");
  return dirs.flatMap<{targetId:string;root:string;task:ReturnType<typeof readTraeTask>;error?:string}>(dir=>{
    const root=join(base,dir.name);
    try { const task=readTraeTask(root);return task?[{targetId:dir.name,root,task,error:undefined as string|undefined}]:[]; }
    catch { return [{targetId:dir.name,root,task:null,error:"State unreadable; retained / 状态不可读，已保留"}]; }
  });
}

export function traeCompletion(text: string, task: string, loading: boolean): string | null {
  const marker = `[CUSTOMBOT_DONE:${task}]`;
  if (loading || !text.includes(marker)) return null;
  const answer = text.replaceAll(marker, "").trim();
  return answer || null;
}

export function canClearTraeDraft(expected: string, actual: string, count: number, dispatched: boolean): boolean {
  return !dispatched && count === 1 && expected.length > 0 && actual.trim() === expected;
}

export function readTraeEndpoint(file: string): { port: number; pid: number } | null {
  try {
    const v = JSON.parse(readFileSync(file, "utf8"));
    if (!Number.isInteger(v.port) || v.port < 1024 || v.port > 65535 || !Number.isInteger(v.pid) || v.pid < 1) return null;
    process.kill(v.pid, 0);
    return { port: v.port, pid: v.pid };
  } catch { return null; }
}
