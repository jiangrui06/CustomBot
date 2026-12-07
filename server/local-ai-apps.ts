import { LOCAL_AI_ICONS } from "../shared/local-ai-icons.ts";
import { existsSync, statSync } from "node:fs";
import { dirname, join, basename, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { findCliCandidates } from "./env-path.ts";
import type { InstanceConfig } from "./contracts.ts";
import { installationComponents, type ComponentInventory } from "./installation-components.ts";

export type LocalAiApp = { id: "workbuddy" | "trae"; name: string; executable?: string; cli?: string; state: "ready" | "component-missing" | "not-found" | "unsupported"; scanned: string[]; runtimePaths?: string[]; componentInventory?: ComponentInventory };
export function workbuddyRuntimePaths(executable: string): string[] {
  return ["app.asar.unpacked", "app", ""].flatMap(layout => ["codebuddy-lite-wb.mjs", "codebuddy-lite.mjs"].map(name => join(dirname(executable), "resources", layout, "cli", "dist", name)));
}
const file = (p: string) => { try { return statSync(p).isFile(); } catch { return false; } };
export function detectLocalAiApps(options: { platform?: string; env?: NodeJS.ProcessEnv; paths?: string[]; traeCli?: string[]; preferredExecutable?: string } = {}): LocalAiApp[] {
  const env = options.env ?? process.env;
  const platform = options.platform ?? process.platform;
  const roots = [env.LOCALAPPDATA && join(env.LOCALAPPDATA, "Programs"), env.ProgramFiles, env["ProgramFiles(x86)"]].filter((x): x is string => Boolean(x));
  const paths = options.paths ?? [];
  return (["workbuddy", "trae"] as const).map(id => {
    const name = id === "workbuddy" ? "WorkBuddy" : "Trae";
    const names = id === "workbuddy" ? ["WorkBuddy", "WorkBuddy AI"] : ["Trae", "Trae CN", "TRAE"];
    const scanned = [...new Set([...paths.filter(p => names.some(n => basename(p).toLowerCase() === `${n}.exe`.toLowerCase())), ...roots.flatMap(root => names.map(n => join(root, n, `${n}.exe`)))])];
    const inventories = new Map<string,ComponentInventory>();
    const components=(exe:string)=>{let value=inventories.get(exe);if(!value){value=installationComponents(join(dirname(exe),"resources"),["codebuddy-lite-wb.mjs","codebuddy-lite.mjs"],workbuddyRuntimePaths(exe));inventories.set(exe,value);}return value;};
    const workbuddyCli = (exe: string) => components(exe).selected;
    const installations = scanned.filter(file);
    const executable = installations.find(exe => exe === options.preferredExecutable) ??
      (id === "workbuddy" ? installations.find(exe => workbuddyCli(exe)) : undefined) ?? installations[0];
    const cli = id === "workbuddy" ? executable && workbuddyCli(executable)
      : (options.traeCli ?? findCliCandidates("traecli")).find(file);
    return { id, name, executable, cli, scanned, ...(id === "workbuddy" && executable ? { runtimePaths: components(executable).checked.length ? components(executable).checked : workbuddyRuntimePaths(executable), componentInventory: components(executable) } : {}), state: platform !== "win32" ? "unsupported" : cli ? "ready" : executable ? "component-missing" : "not-found" };
  });
}
/** Bounded, read-only discovery. No disk-wide traversal and no account files. */
export async function scanLocalAiApps(manual?: string, inventory?: string[]): Promise<LocalAiApp[]> {
  if (manual && (!isAbsolute(manual) || ['\r', '\n', '"', '\0'].some(c => manual.includes(c)))) throw new Error("Choose an absolute application executable path.");
  if (manual && !file(manual)) throw new Error("Application executable does not exist at the selected path.");
  if (manual && !/^(WorkBuddy|WorkBuddy AI|Trae|Trae CN|traecli)(\.exe|\.cmd)$/i.test(basename(manual))) throw new Error("Select a WorkBuddy, Trae, or traecli executable.");
  const paths = [...(inventory ?? await scanWindowsAiExecutables())];
  if (manual) paths.unshift(manual);
  return detectLocalAiApps({ paths, preferredExecutable: manual, ...(manual && /^traecli(?:\.exe|\.cmd)?$/i.test(basename(manual)) ? { traeCli: [manual] } : {}) });
}
const quoted = (value: string) => { if (['"', '\r', '\n', '\0'].some(c => value.includes(c))) throw new Error("Unsupported characters in application path"); return `"${value}"`; };
export function localAiInstance(app: LocalAiApp, mode?: "desktop"): InstanceConfig {
  if (mode === "desktop") {
    if (app.id !== "trae" || !app.executable || app.state === "unsupported") throw new Error("Trae desktop installation was not found.");
    const extension = import.meta.url.endsWith(".ts") ? "ts" : "js";
    const launcher = fileURLToPath(new URL(`./trae-desktop-launch.${extension}`, import.meta.url));
    if (!existsSync(launcher)) throw new Error("Trae desktop adapter is missing from this installation.");
    return { driver: "customAcp", displayName: "Trae 个人版（桌面协作·实验）", icon: LOCAL_AI_ICONS.trae,
      environment: { ELECTRON_RUN_AS_NODE: "1" },
      config: { cli: [process.execPath, "--experimental-strip-types", launcher, app.executable].map(quoted).join(" ") } };
  }
  if (app.state !== "ready" || !app.cli) throw new Error("A compatible runtime was not found. Install the missing component and scan again.");
  if (app.id === "trae") return { driver: "customAcp", displayName: "Trae", icon: LOCAL_AI_ICONS.trae, config: { cli: `${quoted(app.cli)} --acp` } };
  if (!app.executable) throw new Error("WorkBuddy executable not found");
  const extension = import.meta.url.endsWith(".ts") ? "ts" : "js";
  const launcher = fileURLToPath(new URL(`./workbuddy-launch.${extension}`, import.meta.url));
  if (!existsSync(launcher)) throw new Error("WorkBuddy adapter is missing from this installation. Reinstall CustomBot.");
  return { driver: "customAcp", displayName: "WorkBuddy", icon: LOCAL_AI_ICONS.workbuddy, environment: { ELECTRON_RUN_AS_NODE: "1" }, config: { cli: [process.execPath, launcher, app.executable, app.cli].map(quoted).join(" ") } };
}

/** Shared bounded installation discovery for native desktop AI tools. */
export async function scanWindowsAiExecutables(): Promise<string[]> {
  return (await windowsAiInventory()).executables;
}

const desktopNames = ["WorkBuddy", "WorkBuddy AI", "Trae", "Trae CN", "Kimi Code", "ZCode", "Antigravity", "DeepSeek Harness", "Cursor", "Claude"];
export function folderDesktopPaths(folder: string): string[] {
  return folderDesktopInventory(folder).matches;
}
export function folderDesktopInventory(folder: string, extraNames: string[] = []): ComponentInventory {
  const names=desktopNames.map(name=>name+".exe");
  return installationComponents(folder,[...names,...extraNames],names.map(name=>join(folder,name)));
}

export async function windowsAiInventory(): Promise<{ executables: string[]; dirs: string[]; failed?: boolean }> {
  const empty = { executables: [], dirs: [] };
  if (process.platform !== "win32" || process.env.OMB_TEST_SEALED_PATH === "1") return empty;
  const script = String.raw`
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$names = @(${desktopNames.map(n => "'" + n + "'").join(",")})
$exes = @($names | ForEach-Object { $_ + '.exe' })
$paths = @(
  Get-Process -Name $names -ErrorAction SilentlyContinue | ForEach-Object { $_.Path }
  foreach ($view in 'Registry64','Registry32') {
    foreach ($hive in 'CurrentUser','LocalMachine') {
      $root = [Microsoft.Win32.RegistryKey]::OpenBaseKey($hive,$view)
      try {
        foreach ($exe in $exes) {
          $key = $root.OpenSubKey("Software\Microsoft\Windows\CurrentVersion\App Paths\$exe")
          if ($key) { try { $key.GetValue('') } finally { $key.Dispose() } }
        }
        $list = $root.OpenSubKey('Software\Microsoft\Windows\CurrentVersion\Uninstall')
        if ($list) {
          foreach ($entry in $list.GetSubKeyNames()) {
            $key = $list.OpenSubKey($entry)
            if (!$key) { continue }
            try {
              $label = [string]$key.GetValue('DisplayName')
              foreach ($name in $names) {
                if ($label -notmatch ('^' + [regex]::Escape($name) + '(?:$|[ (\-])')) { continue }
                ([string]$key.GetValue('DisplayIcon') -replace ',\s*-?\d+$','').Trim('"')
                $dir = ([string]$key.GetValue('InstallLocation')).Trim('"')
                if ($dir) { [IO.Path]::Combine($dir, ($name + '.exe')) }
              }
            } finally { $key.Dispose() }
          }
          $list.Dispose()
        }
      } finally { $root.Dispose() }
    }
  }
  $shell = New-Object -ComObject WScript.Shell -ErrorAction SilentlyContinue
  if ($shell) {
    foreach ($folder in 'Programs','CommonPrograms') {
      $menu = [Environment]::GetFolderPath($folder)
      if ($menu) {
        Get-ChildItem -LiteralPath $menu -Filter '*.lnk' -Recurse -File -ErrorAction SilentlyContinue |
          Where-Object { $_.BaseName -in $names } | ForEach-Object { $shell.CreateShortcut($_.FullName).TargetPath }
      }
    }
  }
)
$dirs = @(foreach ($scope in 'User','Machine') {
  ([Environment]::GetEnvironmentVariable('Path',$scope) -split ';') | ForEach-Object { [Environment]::ExpandEnvironmentVariables($_.Trim().Trim('"')) }
})
ConvertTo-Json -Compress -InputObject @{executables=@($paths | Where-Object {$_} | Select-Object -Unique); dirs=$dirs}
`;
  try {
    const { stdout } = await promisify(execFile)("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], { windowsHide: true, timeout: 8000, maxBuffer: 256 * 1024 });
    const value = JSON.parse(stdout);
    const localPaths = (items: unknown): string[] => Array.isArray(items) ? items.filter((p): p is string => typeof p === "string" && /^[a-z]:[\\/]/i.test(p)) : [];
    return { executables: localPaths(value.executables), dirs: localPaths(value.dirs) };
  } catch { return { ...empty, failed: true }; }
}
