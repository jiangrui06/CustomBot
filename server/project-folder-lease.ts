import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { TurnResources, type TurnOwner } from "./turn-resources.ts";

/** Serializes app-managed turns in the same working folder; Full access is not a filesystem sandbox. */
export async function claimProjectFolder(resources: TurnResources, owner: TurnOwner, folder: string | undefined, active: () => boolean, waiting: () => void = () => {}): Promise<void> {
  if (!folder) return;
  let path = resolve(folder);
  try { path = realpathSync(path); } catch { /* The engine reports a removed working folder. */ }
  if (process.platform !== "linux") path = path.toLowerCase();
  const key = `project-folder:${path}`;
  const deadline = Date.now() + 30 * 60_000;
  let announced = false;
  try {
    while (active()) {
      if (resources.claim(key, owner)) return;
      if (!announced) { resources.startWaiting(key, owner); waiting(); announced = true; }
      if (Date.now() >= deadline) throw new Error("等待项目文件夹超时，请停止占用目录的任务后重试");
      await new Promise<void>(done => setTimeout(done, 100));
    }
    throw new Error("项目任务已停止，未开始文件操作");
  } finally { resources.stopWaiting(key, owner); }
}
