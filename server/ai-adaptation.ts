import { createHash } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import { basename, delimiter, isAbsolute, join } from "node:path";
import { z } from "zod";
import type { AiCandidate, AiScanDiagnostic } from "../shared/ai-adaptation.ts";
import type { InstanceConfig, InstanceConfigMap } from "./contracts.ts";
import { BUILT_IN_DRIVERS } from "./drivers/builtIn.ts";
import { augmentedPath, findCliCandidates, resetPathCache, splitCliString } from "./env-path.ts";
import { detectLocalAiApps, folderDesktopInventory, windowsAiInventory, localAiInstance, scanLocalAiApps } from "./local-ai-apps.ts";
import { endpointBaseUrl } from "./openai-compat-endpoints.ts";
import { resolveAntigravityRuntime } from "./drivers/antigravity-runtime.ts";
import { serverMayRunFrom } from "./bot-box/program-trust.ts";
import { detectDesktopAgents, scanDesktopAgents } from "./desktop-agent-discovery.ts";

export const manualAiSchema = z.object({
  name: z.string().trim().min(1).max(80), driver: z.string().min(1).max(80),
  cli: z.string().trim().min(1).max(4096).regex(/^[^\r\n\0]+$/).optional(),
  environment: z.record(z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/), z.string().max(8192)).refine(v => Object.keys(v).length <= 32).optional(),
  url: z.string().max(2048).optional(), key: z.string().max(8192).optional(), model: z.string().trim().max(200).optional(),
}).strict();

export function manualAiConfig(input: z.infer<typeof manualAiSchema>): InstanceConfig {
  const driver = BUILT_IN_DRIVERS.find(d => d.driverKind === input.driver);
  if (!driver) throw Error("Unknown AI driver / 未知 AI 类型");
  if (input.driver === "openai-compat") {
    const url = endpointBaseUrl(input.url ?? "");
    if (!url || !input.model) throw Error("Enter a valid API base URL and model / 请填写有效 API 地址和模型");
    return { driver: input.driver, displayName: input.name, config: { url, key: input.key || "local-no-key", model: input.model, managedModels: [input.model] } };
  }
  if (!("cli" in (driver.defaultConfig() as object)) || !input.cli) throw Error("Enter an agent CLI command / 请填写 Agent CLI 命令");
  return { driver: input.driver, displayName: input.name, config: { cli: input.cli }, ...(input.environment ? { environment: input.environment } : {}) };
}

function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, stable(v)]));
  return value;
}
export const adaptationHash = (value: unknown) => createHash("sha256").update(JSON.stringify(stable(value))).digest("hex").slice(0, 24);

/** Identity includes account/configuration, never display name. Secrets stay on the server. */
export function aiConfigIdentity(entry: InstanceConfig): string {
  const driver = BUILT_IN_DRIVERS.find(d => d.driverKind === entry.driver);
  const config = { ...(driver?.defaultConfig() as Record<string, unknown>), ...(entry.config as Record<string, unknown>) };
  if (typeof config.cli === "string" && config.cli) {
    const [command, ...args] = splitCliString(config.cli);
    const path = findCliCandidates(command)[0] ?? command;
    config.cli = [process.platform === "win32" ? path.replaceAll("/", "\\").toLowerCase() : path, ...args];
  }
  return adaptationHash({ driver: entry.driver, config, environment: entry.environment ?? {} });
}

export interface DiscoveredAi { candidate: AiCandidate; config?: InstanceConfig; instanceId?: string; installKimi?: boolean; runtime?:{fingerprint:string;complete:boolean} }

export interface AdaptationProviderStatus {
  instanceId: string;
  displayName?: string;
  readOnly?: boolean;
  policy?: unknown;
  snapshot: { state: string; authenticated?: boolean };
  models: { options: Array<{ id: string }> };
}

/** Reuse the same provider inventory and status as Settings; no secret or raw diagnostic leaves here. */
export function includeProviderCandidates(found: DiscoveredAi[], instances: InstanceConfigMap, statuses: AdaptationProviderStatus[], includeServices = true): DiscoveredAi[] {
  const result = found.map(item => ({ ...item, candidate: { ...item.candidate } }));
  for (const status of statuses) {
    const config = instances[status.instanceId];
    if (!config || config.hidden || config.enabled === false) continue;
    const identity = aiConfigIdentity(config);
    let existing = result.find(item => item.instanceId === status.instanceId || (!item.instanceId && item.config && aiConfigIdentity(item.config) === identity));
    if (!existing) {
      if (!includeServices) continue;
      const driver = BUILT_IN_DRIVERS.find(d => d.driverKind === config.driver);
      if (!driver || (driver.defaultConfig() as { cli?: string }).cli || (config.config as { cli?: string } | undefined)?.cli ||
          status.snapshot.state !== "available" || status.snapshot.authenticated !== true) continue;
      existing = { config, instanceId: status.instanceId, candidate: {
        id: `provider-${adaptationHash(status.instanceId)}`, driver: config.driver, source: "provider", location: "",
        name: status.displayName || config.displayName || driver.metadata.displayName, selectable: true,
      } };
      result.push(existing);
    }
    const candidate = existing.candidate;
    candidate.setupInstanceId = status.instanceId;
    // Generic ACP's ready flag only means its launcher is configured; it does
    // not probe the underlying desktop account's authentication.
    candidate.authenticated = config.driver === "customAcp" ? undefined : status.snapshot.authenticated;
    candidate.models = status.models.options.map(m => m.id).slice(0, 128);
    if (status.readOnly || status.policy) {
      candidate.selectable = false;
      candidate.reason = "managed-provider";
    }
    const cli = (config.config as { cli?: string } | undefined)?.cli;
    if (cli && /(?:^|[\\/])traecli(?:\.cmd|\.exe)?$/i.test(splitCliString(cli)[0]) && candidate.name === "Trae") candidate.name = "Trae CLI";
    existing.instanceId = status.instanceId;
  }
  return result;
}
function installedFile(path: string): boolean {
  try { return statSync(path).isFile(); } catch { return false; }
}

export async function discoverAi(instances: InstanceConfigMap, folder?: string, report: (event: AiScanDiagnostic) => void = () => {}, source?: "local-tools" | "local-api"): Promise<DiscoveredAi[]> {
  const found = new Map<string, DiscoveredAi>();
  const add = (config: InstanceConfig, source: AiCandidate["source"], location: string, instanceId?: string, models?: string[]) => {
    const id = aiConfigIdentity(config);
    const name = config.displayName || BUILT_IN_DRIVERS.find(d => d.driverKind === config.driver)?.metadata.displayName || config.driver;
    if (!found.has(id)) found.set(id, { candidate: { id, name, driver: config.driver, location, source, selectable: true, ...(models ? { models } : {}) }, config, instanceId });
  };
  if (source !== "local-api") {
  resetPathCache();
  const started = Date.now();
  const inventory = process.platform === "win32" && !folder ? await windowsAiInventory().catch(() => ({executables: [], dirs: [], failed: true})) : { executables: [], dirs: [], failed: false };
  if (process.platform === "win32" && !folder) report({source:"windows",state:inventory.failed ? "failed" : "ok",elapsedMs:Date.now()-started});
  const folderSearchPath = folder ? [folder, join(folder, "bin"), join(folder, "resources", "runtime", "cli", "bin")].join(delimiter) : undefined;
  const searchPath = folderSearchPath ?? [augmentedPath(), ...inventory.dirs.filter(serverMayRunFrom)].join(delimiter);
  // One bounded pass shared by all existing CLI drivers, not one traversal per vendor.
  const nestedNames = BUILT_IN_DRIVERS.flatMap(driver=>{
    const cli=(driver.defaultConfig() as {cli?:string}).cli;
    const command=cli ? splitCliString(cli)[0] : "";
    if(!command || /[\\/]/.test(command) || /^(node|python\d*|bash|powershell|cmd)(\.exe)?$/i.test(command)) return [];
    return [command,command+".exe",command+".cmd"];
  });
  // Classify the very same inventory as desktop and CLI: differing traversal
  // limits must never turn an unclassified desktop executable into a CLI.
  const desktopInventory = folder ? folderDesktopInventory(folder,[...nestedNames,"traecli.exe","traecli.cmd"]) : undefined;
  const paths = desktopInventory?.matches ?? inventory.executables;
  const nested = desktopInventory;
  const cliCandidates = (command:string) => {
    const names=new Set([command,command+".exe",command+".cmd"].map(name=>name.toLowerCase()));
    return [...new Map([...findCliCandidates(command,searchPath).filter(installedFile),...(nested?.matches.filter(path=>names.has(basename(path).toLowerCase()))??[])].map(path=>[process.platform==="win32"?path.toLowerCase():path,path])).values()];
  };
  let desktopApps: Awaited<ReturnType<typeof scanDesktopAgents>> = [];
  if (process.platform === "win32") {
    const at=Date.now();
    const kimi=cliCandidates("kimi");
    try { desktopApps=folder ? detectDesktopAgents(paths, findCliCandidates("kimi",folderSearchPath)[0] ?? (!nested?.partial && kimi.length===1 ? kimi[0] : "")) : await scanDesktopAgents(paths); report({source:"desktop",state:desktopInventory?.partial?"partial":"ok",elapsedMs:Date.now()-at}); }
    catch { report({source:"desktop",state:"failed",elapsedMs:Date.now()-at}); }
  }
  const desktopPaths = new Set(desktopApps.map(app => app.location.toLowerCase()));
  const pathStarted = Date.now();
  for (const [id, config] of Object.entries(folder ? {} as InstanceConfigMap : instances)) {
    if (config.enabled === false || config.hidden) continue;
    const raw = config.config as { cli?: string; url?: string } | undefined;
    const driver = BUILT_IN_DRIVERS.find(d => d.driverKind === config.driver);
    const cli = raw?.cli || (driver?.defaultConfig() as { cli?: string })?.cli;
    if (config.driver === "antigravityAgent") {
      const runtime = await resolveAntigravityRuntime(cli, { ...process.env, ...config.environment }).catch(() => null);
      if (runtime) add(config, "configured", runtime.executablePath, id);
      continue;
    }
    if (!cli) continue;
    const [command, ...args] = splitCliString(cli);
    const path = findCliCandidates(command).find(installedFile);
    if (path && !desktopPaths.has(path.toLowerCase()) && args.every(arg => !isAbsolute(arg) || existsSync(arg))) add(config, "configured", path, id);
    else if (!path || args.some(arg=>isAbsolute(arg)&&!existsSync(arg))) {
      const candidateId=`configured-${adaptationHash(id)}`;
      found.set(candidateId,{instanceId:id,config,candidate:{id:candidateId,name:config.displayName||driver?.metadata.displayName||config.driver,driver:config.driver,source:"configured",location:path||command,selectable:false,reason:"path-missing",setupInstanceId:id}});
    }
  }
  for (const driver of BUILT_IN_DRIVERS) {
    if (driver.driverKind === "antigravityAgent") {
      if (!folder && ![...found.values()].some(item => item.config?.driver === driver.driverKind)) {
        const runtime = await resolveAntigravityRuntime().catch(() => null);
        if (runtime) add({ driver: driver.driverKind }, "cli", runtime.executablePath);
      }
      continue;
    }
    const cli = (driver.defaultConfig() as { cli?: string }).cli;
    if (!cli) continue;
    const [command, ...args] = splitCliString(cli);
    if (folder && /[\\/]/.test(command)) continue;
    const candidates=cliCandidates(command);
    for (const path of candidates) {
      if (desktopPaths.has(path.toLowerCase())) continue;
      add({ driver: driver.driverKind, displayName: driver.metadata.displayName, config: { cli: [`"${path}"`, ...args].join(" ") } }, "cli", path);
    }
  }
  report({source:"path",state:nested?.partial?"partial":"ok",elapsedMs:Date.now()-pathStarted,locations:[...new Set(searchPath.split(delimiter).filter(Boolean))].slice(0,128)});
  if (process.platform === "win32") {
    for (const app of desktopApps) {
      if(app.installKimi && [...found.values()].some(item=>item.config?.driver==="kimiAgent")) continue;
      if (app.desktopOnly) {
        {
          const id = adaptationHash([app.config.driver, "desktop", app.location.toLowerCase()]);
          found.set(id, { candidate: { id, driver: app.config.driver, name: app.name, source: "desktop", location: app.location,
            selectable: false, reason: "missing-runtime", setupInstanceId: Object.keys(instances).find(key =>
              instances[key].driver === app.config.driver && !instances[key].hidden && instances[key].enabled !== false) } });
        }
        continue;
      }
      add(app.config, "desktop", app.location);
      const discovered = found.get(aiConfigIdentity(app.config))!;
      // The same CLI may already have been found on PATH. Keep a person's configured
      // label, otherwise show the desktop name they recognize without duplicating it.
      const driverLabel = BUILT_IN_DRIVERS.find(d => d.driverKind === app.config.driver)?.metadata.displayName;
      if (discovered.candidate.source === "cli" || discovered.candidate.name === driverLabel) {
        Object.assign(discovered.candidate, { name: app.name, source: "desktop", location: app.location });
        if (!discovered.instanceId) discovered.config = app.config;
      }
      if (app.experimentalAdapter) found.get(aiConfigIdentity(app.config))!.candidate.experimentalAdapter = app.experimentalAdapter;
      if (app.installKimi) {
        const item = found.get(aiConfigIdentity(app.config))!;
        item.installKimi = true; item.candidate.installsRuntime = true;
      }
    }
    const dsh = join(process.env.LOCALAPPDATA ?? "", "Programs", "DeepSeek Harness", "resources", "runtime", "cli", "bin", "dsh.cmd");
    if (!folder && installedFile(dsh)) add({ driver: "deepseekAgent", displayName: "DeepSeek Harness", config: { cli: `"${dsh}"` } }, "desktop", dsh);
    const localPrimary = await Promise.resolve().then(() => folder ? detectLocalAiApps({ env: {}, paths, traeCli: cliCandidates("traecli") }) : scanLocalAiApps(undefined, paths)).catch(() => { report({source:"desktop",state:"partial",elapsedMs:0}); return []; });
    const localApps = localPrimary.flatMap(app=>{
      const traeCandidates=app.id==="trae"?cliCandidates("traecli"):[];
      if(traeCandidates.length) return traeCandidates.map(cli=>({...app,cli,state:"ready" as const}));
      const executables=[...new Map(app.scanned.filter(installedFile).map(path=>[path.toLowerCase(),path])).values()];
      return executables.length ? executables.map(executable=>executable===app.executable?app:detectLocalAiApps({env:{},paths:[executable],preferredExecutable:executable,traeCli:app.cli&&app.id==="trae"?[app.cli]:[]}).find(row=>row.id===app.id)!) : [app];
    });
    for (const app of localApps) {
      if (app.state === "ready") add(localAiInstance(app), "desktop", app.cli!);
      else if (app.executable) {
        const id=adaptationHash([app.id,app.executable.toLowerCase()]);
        found.set(id, { candidate: { id, name: app.name, driver: "customAcp", location: app.executable, source: "desktop", selectable: false, reason: app.id === "trae" ? "desktop-experimental" : "missing-runtime", desktopSetup: { id: app.id, executable: app.executable, runtimePaths: app.runtimePaths, componentIssue: app.componentInventory?.partial ? "partial" : (app.componentInventory?.matches.length ?? 0) > 1 ? "ambiguous" : app.componentInventory?.packedArchive ? "packed" : undefined } } });
      }
    }
  }
  }
  if (folder || source === "local-tools") return [...found.values()];
  await Promise.all([ ["Ollama", "http://127.0.0.1:11434/v1"], ["LM Studio", "http://127.0.0.1:1234/v1"] ].map(async ([name, url]) => {
    const at=Date.now();
    try {
      const response = await fetch(`${url}/models`, { signal: AbortSignal.timeout(2000), redirect: "error" });
      if (!response.ok) { report({source:"local-api",state:"failed",elapsedMs:Date.now()-at,locations:[url]}); return; }
      const data = await response.json() as { data?: { id?: string }[] };
      const models = Array.isArray(data.data) ? data.data.slice(0, 128).map(m => m?.id).filter((id): id is string => typeof id === "string" && id.length > 0 && id.length <= 200) : [];
      if (models.length) add({ driver: "openai-compat", displayName: name, config: { url, key: "local-no-key", model: models[0], managedModels: models } }, "local-api", url, undefined, models);
      else found.set(url, { candidate: { id: adaptationHash(url), name, driver: "openai-compat", location: url, source: "local-api", selectable: false, reason: "no-models" } });
      report({source:"local-api",state:"ok",elapsedMs:Date.now()-at,locations:[url]});
    } catch (error) { const code=(error as {cause?:{code?:string}})?.cause?.code;report({source:"local-api",state:code==="ECONNREFUSED"?"unavailable":"failed",elapsedMs:Date.now()-at,locations:[url]}); }
  }));
  return [...found.values()];
}
