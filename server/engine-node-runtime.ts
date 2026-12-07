import { existsSync, readFileSync } from "node:fs";
import { delimiter, dirname, join, resolve } from "node:path";

const prefixes = new Set<string>();
export function registerManagedNodePrefix(prefix: string): void { prefixes.add(resolve(prefix).toLowerCase()); }

/** Only the reviewed Windows bundle, never Electron masquerading as Node. */
export function bundledNodeRuntime(resources = process.env.OMB_RESOURCES_PATH, platform = process.platform): { node: string; npm: string; dir: string } | null {
  if (platform !== "win32" || !resources) return null;
  const dir = join(resources, "node-runtime");
  try {
    const manifest = JSON.parse(readFileSync(join(dir, "runtime.json"), "utf8"));
    const node = join(dir, "node.exe"), npm = join(dir, "node_modules", "npm", "bin", "npm-cli.js");
    return manifest.version === "24.23.0" && manifest.platform === "win32-x64" && existsSync(node) && existsSync(npm) ? {node, npm, dir} : null;
  } catch { return null; }
}

export function managedNodeForPrefix(prefix: string): string | null {
  return prefixes.has(resolve(prefix).toLowerCase()) ? bundledNodeRuntime()?.node ?? null : null;
}

/** Scope PATH changes to children of our runtime, preserving the caller's other settings. */
export function bundledNodeEnvironment(command: string, env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const runtime = bundledNodeRuntime();
  if (!runtime || resolve(command).toLowerCase() !== resolve(runtime.node).toLowerCase()) return env;
  const next = {...env};
  const pathKey = Object.keys(next).find(key => key.toLowerCase() === "path");
  const path = pathKey ? next[pathKey] : "";
  for (const key of Object.keys(next)) if (key.toLowerCase() === "path") delete next[key];
  next.PATH = [dirname(runtime.node), ...(path ?? "").split(delimiter).filter(p => p.toLowerCase() !== runtime.dir.toLowerCase())].join(delimiter);
  return next;
}
