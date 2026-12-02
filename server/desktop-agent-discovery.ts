import { statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { enginesBinDir } from "./engine-install.ts";
import { findCliCandidates } from "./env-path.ts";
import { scanWindowsAiExecutables } from "./local-ai-apps.ts";
import type { InstanceConfig } from "./contracts.ts";

const file = (path: string) => { try { return statSync(path).isFile(); } catch { return false; } };
export interface DesktopAgent {
  name: string; location: string; config: InstanceConfig; installKimi?: boolean; desktopOnly?: boolean; experimentalAdapter?: "zcode";
}

/** No model invocation or installation during discovery. */
export function detectDesktopAgents(paths: string[], kimiCli = findCliCandidates("kimi")[0], runtimeBin = enginesBinDir()): DesktopAgent[] {
  const found: DesktopAgent[] = [];
  for (const path of new Set(paths)) {
    if (!file(path)) continue;
    if (basename(path).toLowerCase() === "antigravity.exe" && file(join(dirname(path), "resources", "app.asar"))) {
      found.push({ name: "Antigravity", location: path, config: { driver: "antigravityAgent" }, desktopOnly: true });
    }
    const exe = basename(path).toLowerCase();
    if ((exe === "cursor.exe" || exe === "claude.exe") && (file(join(dirname(path), "resources", "app.asar")) || file(join(dirname(path), "resources", "app", "product.json")))) {
      const cursor = exe === "cursor.exe";
      found.push({ name: cursor ? "Cursor" : "Claude", location: path, config: { driver: cursor ? "cursorAgent" : "claudeAgent" }, desktopOnly: true });
    }
    if (exe === "deepseek harness.exe") {
      const cli = join(dirname(path), "resources", "runtime", "cli", "bin", "dsh.cmd");
      found.push({ name: "DeepSeek Harness", location: path, config: { driver: "deepseekAgent", displayName: "DeepSeek Harness", config: { cli: '"' + cli + '"' } }, desktopOnly: !file(cli) });
    }
    if (basename(path).toLowerCase() === "kimi code.exe") {
      const cli = kimiCli || join(runtimeBin, "kimi.cmd");
      found.push({ name: "Kimi Code", location: path, config: { driver: "kimiAgent", displayName: "Kimi Code", config: { cli: `"${cli}"` } }, ...(!kimiCli ? { installKimi: true } : {}) });
    }
    if (basename(path).toLowerCase() === "zcode.exe" && file(join(dirname(path), "resources", "glm", "zcode.cjs")) && file(join(dirname(path), "resources", "app.asar"))) {
      found.push({ name: "ZCode", location: path, desktopOnly: true, config: { driver: "customAcp", displayName: "ZCode" } });
    }
  }
  return found;
}
export async function scanDesktopAgents(inventory?: string[]): Promise<DesktopAgent[]> {
  if (process.platform !== "win32") return [];
  const roots = [process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "Programs"), process.env.ProgramFiles].filter((v): v is string => Boolean(v));
  return detectDesktopAgents([...(inventory ?? await scanWindowsAiExecutables()), ...roots.flatMap(root => [join(root, "Kimi Code", "Kimi Code.exe"), join(root, "kimi-code-app", "Kimi Code.exe"), join(root, "ZCode", "ZCode.exe"), join(root, "antigravity", "Antigravity.exe")])]);
}
