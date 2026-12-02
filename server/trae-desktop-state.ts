import { closeSync, existsSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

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
export function acquireTraeDesktop(root: string, task: string) {
  mkdirSync(root, { recursive: true });
  const lock = join(root, "active.json");
  if (existsSync(lock)) throw new Error(`Trae 桌面已有任务或上次执行结果未确认。请先查看 Trae，再关闭对应任务；状态记录：${lock}`);
  const fd = openSync(lock, "wx");
  closeSync(fd);
  const save = (phase: string) => writeFileSync(lock, JSON.stringify({ task, pid: process.pid, phase, updatedAt: new Date().toISOString() }));
  save("preparing");
  let sent = false;
  return {
    dispatched() { sent = true; save("dispatched"); },
    release(completed: boolean) {
      if (completed || !sent) unlinkSync(lock);
      else save("uncertain");
    },
  };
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
