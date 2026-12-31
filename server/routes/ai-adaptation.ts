import { isAbsolute } from "node:path";
import { stat } from "node:fs/promises";
import { aiDiscoveryWorkers } from "../ai-discovery-worker.ts";
import { loadVerificationRegistry } from "../verification-startup.ts";
import { z } from "zod";
import { adaptationHash, aiConfigIdentity, discoverAi, includeProviderCandidates, manualAiConfig, manualAiSchema, type AdaptationProviderStatus, type DiscoveredAi } from "../ai-adaptation.ts";
import { instanceConfigs, persistableInstanceConfigs, type AppConfig } from "../config.ts";
import type { InstanceConfigMap } from "../contracts.ts";
import { BUILT_IN_DRIVERS } from "../drivers/builtIn.ts";
import { checkEngine } from "../engine-check.ts";
import { installNpmEngine } from "../engine-install.ts";
import { ProviderRegistry } from "../harness/registry.ts";
import { fromPairedDevice, isLoopbackHost, isProxied, ownerOrAdmin } from "../request-auth.ts";
import { redactSecretsInText } from "../redact.ts";
import type { Store, BotRecord } from "../store.ts";
import type { WireBot } from "../../shared/wire.ts";
import type { BusyFlag } from "./config.ts";
import type { AiScanDiagnostic, AiVerificationRecord } from "../../shared/ai-adaptation.ts";
import { AiVerificationRecords, verificationFingerprint, verificationRuntime } from "../ai-verification-records.ts";
import type { ProjectLeaseStore } from "../project-lease-store.ts";
import { PASS, type RouteHandler } from "./table.ts";

export interface AiAdaptationDeps {
  statusTimeoutMs?: number;
  projectLeases?: ProjectLeaseStore;
  verificationFile?: string;
  verificationRecords?: AiVerificationRecords;
  cfg: AppConfig;
  hosted: boolean;
  busy: BusyFlag;
  store: Pick<Store, "bot">;
  wireBot(bot: BotRecord): WireBot;
  persist(instanceId: string, instances: InstanceConfigMap): Promise<void>;
  createBot: RouteHandler;
  discover?: typeof discoverAi;
  describe?: () => Promise<AdaptationProviderStatus[]>;
  registry?: () => Pick<ProviderRegistry, "load" | "get" | "disposeAll">;
  check?: typeof checkEngine;
  installKimi?: () => Promise<void>;
}
const inputSchema = z.object({
  requestId: z.string().uuid().optional(),
  retryCreationOnly: z.literal(true).optional(),
  candidateId: z.string().max(200).optional(), manual: manualAiSchema.optional(),
  name: z.string().trim().min(1).max(80), model: z.string().trim().max(200).optional(),
}).strict().refine(v => Boolean(v.candidateId) !== Boolean(v.manual), "Choose a scanned tool or enter a manual configuration");

async function providerStatusWithin(deps: AiAdaptationDeps, report: (event:AiScanDiagnostic)=>void) {
 if(!deps.describe)return undefined;
 const started=Date.now();
 return new Promise<AdaptationProviderStatus[]|undefined>(resolve=>{
  let settled=false;
  const finish=(value?:AdaptationProviderStatus[])=>{if(settled)return;settled=true;clearTimeout(timer);report({source:"providers",state:value?"ok":"failed",elapsedMs:Date.now()-started});resolve(value);};
  const timer=setTimeout(()=>finish(),deps.statusTimeoutMs ?? 8000);
  void Promise.resolve().then(()=>deps.describe!()).then(value=>finish(value),()=>finish());
 });
}

/** A staged check never writes an instance. Commit and bot creation use the existing host lock and bot route. */
export function createAiAdaptationRoutes(deps: AiAdaptationDeps): RouteHandler {
  const verification = deps.verificationRecords ?? new AiVerificationRecords(deps.verificationFile);
  const candidates = new Map<string, { at: number; item: DiscoveredAi }>();
  const scans = {tools:0,services:0};
  const running = new Set<string>();
  // A continuation is issued only after a successful check and durable save.
  // Scan history alone cannot authorize skipping verification or a fresh login.
  const pending = new Map<string, {
    botId: string; fingerprint: string; requestedModel: string | undefined; model: string; checkedAt: number;
    committed?: { requestId: string; threadId: string; createdAt: number };
  }>();
  const retryWindowMs = 120_000;
  return async ctx => {
    const { req, res, path, method, auth, json, readBody } = ctx;
    if (path !== "/api/ai-adaptation" && path !== "/api/project-leases") return PASS;
    if (deps.hosted || !ownerOrAdmin(auth) || (auth.kind === "loopback" && auth.trust === "service") || isProxied(req) || !isLoopbackHost(req.socket.remoteAddress) || fromPairedDevice(req, auth)) return json(res, 403, { error: "Only this computer's owner can adapt local AI tools." });
    res.setHeader("cache-control", "no-store");
    if(path==="/api/project-leases"){
      if(!deps.projectLeases)return json(res,404,{error:"Project leases unavailable"});
      if(method==="GET")return json(res,200,{leases:await deps.projectLeases.list()});
      if(method!=="POST")return json(res,405,{error:"method not allowed"});
      if(!String(req.headers["content-type"]??"").toLowerCase().startsWith("application/json"))return json(res,415,{error:"content-type must be application/json"});
      try{const body=z.object({id:z.string().uuid(),confirmedStopped:z.literal(true)}).strict().parse(await readBody(req,4096));await deps.projectLeases.recover(body.id,body.confirmedStopped);return json(res,200,{ok:true});}
      catch(error){return json(res,409,{error:error instanceof Error?error.message:"Recovery failed"});}
    }
    if (method === "GET") {
      const drivers = BUILT_IN_DRIVERS.filter(d => Boolean((d.defaultConfig() as { cli?: string }).cli) || d.driverKind === "customAcp" || d.driverKind === "openai-compat").map(d => ({ id: d.driverKind, name: d.metadata.displayName }));
      if (ctx.url.searchParams.get("drivers") === "1") return json(res, 200, { drivers });
      const folder = ctx.url.searchParams.get("folder");
      const source = ctx.url.searchParams.get("source");
      if (source !== null && source !== "local-tools" && source !== "local-api") return json(res, 400, {error:"Invalid scan source"});
      if (folder && source === "local-api") return json(res, 400, {error:"Local services do not use an installation directory"});
      if (folder !== null && (!isAbsolute(folder) || folder.includes(process.platform === "win32" ? ";" : ":") || folder.length > 4096 || /[\r\n\0"]/.test(folder) ||
        (process.platform === "win32" && !/^[a-z]:[\\/]/i.test(folder)) || !(await stat(folder).catch(() => undefined))?.isDirectory())) {
        return json(res, 400, { error: "Choose an existing local installation directory / 请选择本机已有的安装目录" });
      }
      const persisted = persistableInstanceConfigs(deps.cfg);
      const runtimeInstances=instanceConfigs(deps.cfg);
      const snapshot=JSON.stringify(runtimeInstances);
      const tools = source !== "local-api" ? ++scans.tools : undefined;
      const services = source !== "local-tools" && !folder ? ++scans.services : undefined;
      const diagnostics: AiScanDiagnostic[] = [];
      const report = (event: AiScanDiagnostic) => { diagnostics.push(event); };
      const stop = new AbortController();
      const closed = () => { if (!res.writableEnded) stop.abort(); };
      res.on("close", closed);
      let detected: DiscoveredAi[], statuses: AdaptationProviderStatus[] | undefined;
      try {
        const statusPromise=source==="local-api"?Promise.resolve(undefined):providerStatusWithin(deps,report);
        [detected, statuses] = await Promise.all([
          deps.discover ? (source ? deps.discover(persisted, folder ?? undefined, report, source) : deps.discover(persisted, folder ?? undefined, report)) : aiDiscoveryWorkers.scan({instances:persisted,runtimeInstances,folder:folder??undefined,source:source??undefined},report,stop.signal,statusPromise),
          deps.discover?statusPromise:undefined,
        ]);
      } catch (error) {
        if (!stop.signal.aborted) return json(res,503,{error:redactSecretsInText(error instanceof Error?error.message:"Scan failed"),diagnostics});
        return;
      } finally { res.off("close",closed); }
      const found = deps.discover&&statuses ? includeProviderCandidates(detected, persisted, statuses, !folder) : detected;
      // A cancelled browser request must not replace the selectable inventory
      // after its results can no longer be shown to the person.
      if(res.destroyed)return;
      if ((tools !== undefined && tools !== scans.tools) || (services !== undefined && services !== scans.services)) return json(res,409,{error:"A newer scan superseded this scan / 已有较新的扫描，请重新查看结果"});
      if(snapshot!==JSON.stringify(instanceConfigs(deps.cfg)))return json(res,409,{error:"Settings changed during scan; scan again / 扫描期间设置已变化，请重新扫描"});
      for(const item of found) if(item.instanceId && runtimeInstances[item.instanceId]) {const runtime=item.runtime??(deps.discover?verificationRuntime(runtimeInstances[item.instanceId]):undefined);if(runtime)item.candidate.verification=verification.view(item.instanceId,runtime.fingerprint,runtime.complete);}
      for (const [id, value] of candidates) if (Date.now() - value.at > 30 * 60_000 || (value.item.candidate.source === "local-api" ? services !== undefined : tools !== undefined)) candidates.delete(id);
      for (const item of found) candidates.set(item.candidate.id, { at: Date.now(), item });
      return json(res, 200, { candidates: found.map(v => v.candidate), drivers, diagnostics, scannedAt:Date.now() });
    }
    if (method !== "POST") return json(res, 405, { error: "method not allowed" });
    if (!String(req.headers["content-type"] ?? "").toLowerCase().startsWith("application/json")) return json(res, 415, { error: "content-type must be application/json" });
    const parsed = inputSchema.safeParse(await readBody(req, 64 * 1024));
    if (!parsed.success) return json(res, 400, { error: parsed.error.issues[0]?.message ?? "Invalid configuration" });
    const input = parsed.data;
    const saved = input.candidateId ? candidates.get(input.candidateId) : undefined;
    if (input.candidateId && (!saved?.item.config || Date.now() - saved.at > 30 * 60_000)) return json(res, 409, { error: "Scan again before connecting / 请重新扫描后连接" });
    if (saved && !saved.item.candidate.selectable) return json(res, 422, { error: "Configure this provider first, then scan again / 请先完成提供方配置，再重新扫描" });
    let config;
    try { config = input.manual ? manualAiConfig(input.manual) : saved!.item.config!; }
    catch (error) { return json(res, 400, { error: String(error) }); }
    const identity = aiConfigIdentity(config);
    const existing = Object.entries(persistableInstanceConfigs(deps.cfg)).find(([id, v]) => v.enabled !== false && !v.hidden &&
      (saved?.item.instanceId ? id === saved.item.instanceId && aiConfigIdentity(v) === identity : aiConfigIdentity(v) === identity));
    if (saved?.item.instanceId && !existing) return json(res, 409, { error: "Provider settings changed. Scan again / 提供方设置已变化，请重新扫描" });
    const instanceId = existing?.[0] ?? `auto-ai-${identity}`;
    const model = input.model || input.manual?.model || undefined;
    // The old ID encoded both automatic and literal "default" as the same string.
    // An old bot stores only its resolved model. Keep a literal match for that model
    // and leave it intact when an automatic selection requests the provider default.
    const ambiguous = model === undefined || model === "default";
    let botId = `auto-bot-${adaptationHash([instanceId, ambiguous ? { model: model ?? null } : model])}`;
    if (ambiguous) {
      const legacyId = `auto-bot-${adaptationHash([instanceId, "default"])}`;
      const legacy = deps.store.bot(legacyId);
      if (!deps.store.bot(botId) && legacy?.modelSelection.instanceId === instanceId &&
          (legacy.modelSelection.model === "default") === (model === "default")) {
        botId = legacyId;
      }
    }
    const prior = deps.store.bot(botId);
    const priorModel = prior?.modelSelection.model;
    if (prior) {
      if (prior.modelSelection.instanceId !== instanceId || (model && prior.modelSelection.model !== model)) return json(res, 409, { error: "This bot was reconfigured. Manage the existing bot / 此 Bot 的配置已被修改，请管理已有 Bot" });
    }
    if (running.has(instanceId)) return json(res, 409, { error: "This tool is already being verified. Wait, then retry / 正在验证此工具，请稍后重试" });
    running.add(instanceId);
    const stop = new AbortController();
    const disconnected = () => { if (!res.writableEnded) stop.abort(); };
    res.on("close", disconnected);
    let registry: ReturnType<NonNullable<AiAdaptationDeps["registry"]>> | undefined;
    let phase: "verify" | "save" | "create" = "verify";
    let latestCheck: AiVerificationRecord | undefined;
    try {
      const requireCheck = () => json(res, 409, { phase: "reverify", error: "Verify this connection again / 请重新验证此连接" });
      if (saved?.item.installKimi) {
        if (input.retryCreationOnly) return requireCheck();
        await (deps.installKimi ?? (() => installNpmEngine("@moonshot-ai/kimi-code", { cli: "kimi", version: "2.8.1" })))();
        saved.item.installKimi = false;
        saved.item.candidate.installsRuntime = false;
        if (stop.signal.aborted) return;
      }
      // Verification must use the same routed credentials as normal provider calls.
      // Keep the materialized secrets out of persisted instance settings and scan responses.
      const runtimeConfig = existing ? instanceConfigs(deps.cfg)[instanceId] : config;
      const runtimeIdentity = aiConfigIdentity(runtimeConfig);
      const { fingerprint, complete } = verificationRuntime(runtimeConfig);
      const now = Date.now();
      for (const [id, item] of pending) {
        if (now < item.checkedAt || now - item.checkedAt >= retryWindowMs) pending.delete(id);
      }
      const retry = pending.get(instanceId);
      latestCheck = verification.view(instanceId, fingerprint, complete)?.[0];
      // A failed creation can be retried after renaming. A successful creation can only
      // be acknowledged again by its own request, while the same bot still exists.
      const resume = existing && retry && retry.botId === botId && retry.fingerprint === fingerprint
        && retry.requestedModel === model && (model === undefined || model === retry.model)
        && latestCheck?.ok && latestCheck.checkedAt === retry.checkedAt && latestCheck.model === retry.model
        && (retry.committed
          ? prior && priorModel === retry.model && retry.committed.requestId === input.requestId
            && prior.threadId === retry.committed.threadId && prior.createdAt === retry.committed.createdAt
          : !prior) ? retry : undefined;
      let selectedModel = resume?.model;
      if (!resume) {
        // A mismatched retry may not consume another request's receipt or start a billable check.
        if (input.retryCreationOnly) return requireCheck();
        pending.delete(instanceId);
        registry = deps.registry?.() ?? new ProviderRegistry(BUILT_IN_DRIVERS);
        await loadVerificationRegistry(registry, { [instanceId]: runtimeConfig }, stop.signal);
        const instance = registry.get(instanceId);
        if (!instance) return json(res, 422, { phase, error: "The AI driver could not start / AI 驱动无法启动" });
        selectedModel = model || priorModel || instance.models.default || "";
        const checked = await (deps.check ?? checkEngine)(instance, { timeoutMs: 60_000, model: selectedModel || undefined, signal: stop.signal });
        if (stop.signal.aborted) return;
        verification.record(instanceId, fingerprint, selectedModel, checked.ok === true, checked.ok === false ? checked.reason : undefined);
        latestCheck = verification.view(instanceId, fingerprint, complete)?.[0];
        if (checked.ok !== true) return json(res, 422, { phase, error: "error" in checked ? checked.error : "This engine cannot verify a reply / 此引擎不支持回复验证", check: checked, latestCheck });
      }
      phase = "save";
      const saveFailure = (error: string) => json(res, 409, { phase, error, verified: true, saved: false, latestCheck });
      if (deps.busy.get()) return saveFailure("Provider settings are being updated. Retry / 设置正在更新，请重试");
      deps.busy.set(true);
      try {
        const instances = persistableInstanceConfigs(deps.cfg);
        if (saved && !candidates.has(input.candidateId!)) return saveFailure("Installation no longer appears in the latest scan / 最新扫描已无此安装，请重新扫描");
        if (verificationFingerprint(runtimeConfig) !== fingerprint) return saveFailure("Program changed during verification. Scan again / 验证期间程序发生变化，请重新扫描");
        // Another settings operation may have changed this account during verification.
        if (existing && (!instances[instanceId] || aiConfigIdentity(instances[instanceId]) !== identity)) return saveFailure("Configuration changed during verification. Scan again / 配置已变化，请重新扫描");
        if (existing && aiConfigIdentity(instanceConfigs(deps.cfg)[instanceId]) !== runtimeIdentity) return saveFailure("Provider credentials changed during verification. Scan again / 验证期间提供方凭据发生变化，请重新扫描");
        const remember = (committed?: BotRecord) => {
          if (!latestCheck?.ok || (committed && !input.requestId)) {
            pending.delete(instanceId);
            return;
          }
          pending.set(instanceId, {
            botId, fingerprint, requestedModel: model, model: selectedModel ?? "", checkedAt: latestCheck.checkedAt,
            ...(committed && input.requestId
              ? { committed: { requestId: input.requestId, threadId: committed.threadId, createdAt: committed.createdAt } }
              : {}),
          });
        };
        if (prior) {
          const current = deps.store.bot(botId);
          if (!current || current.threadId !== prior.threadId || current.createdAt !== prior.createdAt ||
              current.modelSelection.instanceId !== instanceId || current.modelSelection.model !== priorModel) {
            return saveFailure("Bot changed during verification. Scan again / 验证期间 Bot 已变化，请重新扫描");
          }
          remember(current);
          return json(res, 200, { bot: deps.wireBot(current), instanceId, existing: true, verified: true, saved: true, latestCheck });
        }
        if (!existing) {
          if (instances[instanceId] && aiConfigIdentity(instances[instanceId]) !== identity) return saveFailure("Instance conflict");
          instances[instanceId] = config;
          await deps.persist(instanceId, instances);
        }
        phase = "create";
        if (!resume) remember();
        if (stop.signal.aborted) return;
        // Reuse all normal limits/defaults/validation and side effects, with a durable deterministic bot id.
        return await deps.createBot({
          ...ctx, path: "/api/bots",
          readBody: async () => ({ id: botId, name: input.name, modelSelection: { instanceId, model: selectedModel || null } }),
          json: (response, status, body) => {
            if (status >= 200 && status < 300) {
              const current = deps.store.bot(botId);
              if (current) remember(current);
              else pending.delete(instanceId);
            }
            return json(response, status, { ...(body as object), instanceId, phase, verified: true, saved: true, latestCheck });
          },
        });
      } finally { deps.busy.set(false); }
    } catch (error) {
      if (!stop.signal.aborted) return json(res, 400, { error: redactSecretsInText(error instanceof Error ? error.message : String(error)).slice(0, 1000),
        instanceId, phase, verified: phase !== "verify", saved: phase === "create", latestCheck: phase === "verify" ? undefined : latestCheck });
    } finally {
      res.off("close", disconnected);
      try { await registry?.disposeAll(); } finally { running.delete(instanceId); }
    }
  };
}
