import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { TurnResources, type TurnOwner } from "./turn-resources.ts";
import { desktopProjectBlocker } from "./desktop-project-guard.ts";

/** Serializes app-managed turns in the same working folder; Full access is not a filesystem sandbox. */
export async function claimProjectFolder(resources: TurnResources, owner: TurnOwner, folder: string | undefined, active: () => boolean, waiting: (reason?: string) => void = () => {}, desktopBlocker = desktopProjectBlocker): Promise<void> {
  if (!folder) return;
  let path = resolve(folder);
  try { path = realpathSync(path); } catch { /* The engine reports a removed working folder. */ }
  if (process.platform !== "linux") path = path.toLowerCase();
  const key = `project-folder:${path}`;
  const deadline = Date.now() + 30 * 60_000;
  let announced = false;
  let delay = 100;
  try {
    while (active()) {
      const nativeHold = desktopBlocker(path);
      if (!nativeHold && resources.claim(key, owner)) return;
      if (!nativeHold && resources.projectNeedsReview(key)) {
        throw new Error("项目上次执行结果未确认，本次未启动。请到 AI → 特殊桌面连接检查项目占用，确认原工具已停止并核对结果后，再解除占用并发送剩余任务。");
      }
      if (!announced) { resources.startWaiting(key, owner); waiting(nativeHold ?? "等待项目文件操作结束；若占用未解除，可到 AI → 特殊桌面连接检查跨实例占用。"); announced = true; }
      if (Date.now() >= deadline) throw new Error("等待项目文件夹超时，请停止占用目录的任务后重试");
      await new Promise<void>(done => setTimeout(done, delay));
      delay = Math.min(1000, Math.round(delay * 1.5));
    }
    throw new Error("项目任务已停止，未开始文件操作");
  } finally { resources.stopWaiting(key, owner); }
}
