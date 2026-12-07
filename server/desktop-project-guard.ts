import { readdirSync, realpathSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { readTraeTask, traeDesktopBase } from "./trae-desktop-state.ts";

function canonical(folder: string) {
  let path = resolve(folder);
  try { path = realpathSync(path); } catch { /* Removed projects still need a conservative comparison. */ }
  return (process.platform === "linux" ? path : path.toLowerCase()).replace(/\\/g, "/").replace(/\/$/, "");
}
/** A stopped chat does not stop native execution. All providers observe the durable native hold. */
export function desktopProjectBlocker(folder: string, base = traeDesktopBase()): string | undefined {
  let entries;
  try { entries = readdirSync(base, { withFileTypes: true }); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return; throw error; }
  const requested = canonical(folder);
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^[a-f0-9]{16}$/.test(entry.name)) continue;
    try {
      const task = readTraeTask(join(base, entry.name));
      if (!task) continue;
      if (!task.cwd || !isAbsolute(task.cwd)) return "Trae 旧任务缺少项目记录，请先到 AI → 特殊桌面连接检查原任务。";
      const held = canonical(task.cwd);
      if (held === requested || held.startsWith(requested + "/") || requested.startsWith(held + "/"))
        return "等待 Trae 原任务结束并确认结果；停止等待不会停止原生执行，请到 AI → 特殊桌面连接检查原任务。";
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
      throw Error("无法确认 Trae 原任务的项目占用，未启动文件操作。请检查原任务记录。", { cause: error });
    }
  }
}
