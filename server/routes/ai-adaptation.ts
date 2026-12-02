import { isAbsolute } from "node:path";
import { statSync } from "node:fs";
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
import { PASS, type RouteHandler } from "./table.ts";

export interface AiAdaptationDeps {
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
  candidateId: z.string().max(200).optional(), manual: manualAiSchema.optional(),
  name: z.string().trim().min(1).max(80), model: z.string().trim().max(200).optional(),
}).strict().refine(v => Boolean(v.candidateId) !== Boolean(v.manual), "Choose a scanned tool or enter a manual configuration");

/** A staged check never writes an instance. Commit and bot creation use the existing host lock and bot route. */
export function createAiAdaptationRoutes(deps: AiAdaptationDeps): RouteHandler {
  const candidates = new Map<string, { at: number; item: DiscoveredAi }>();
  const running = new Set<string>();
  return async ctx => {
    const { req, res, path, method, auth, json, readBody } = ctx;
    if (path !== "/api/ai-adaptation") return PASS;
    if (deps.hosted || !ownerOrAdmin(auth) || (auth.kind === "loopback" && auth.trust === "service") || isProxied(req) || !isLoopbackHost(req.socket.remoteAddress) || fromPairedDevice(req, auth)) return json(res, 403, { error: "Only this computer's owner can adapt local AI tools." });
    res.setHeader("cache-control", "no-store");
    if (method === "GET") {
      const drivers = BUILT_IN_DRIVERS.filter(d => Boolean((d.defaultConfig() as { cli?: string }).cli) || d.driverKind === "customAcp" || d.driverKind === "openai-compat").map(d => ({ id: d.driverKind, name: d.metadata.displayName }));
      if (ctx.url.searchParams.get("drivers") === "1") return json(res, 200, { drivers });
      const folder = ctx.url.searchParams.get("folder");
      if (folder !== null && (!isAbsolute(folder) || folder.includes(process.platform === "win32" ? ";" : ":") || folder.length > 4096 || /[\r\n\0"]/.test(folder) ||
        (process.platform === "win32" && !/^[a-z]:[\\/]/i.test(folder)) || !statSync(folder, { throwIfNoEntry: false })?.isDirectory())) {
        return json(res, 400, { error: "Choose an existing local installation directory / 请选择本机已有的安装目录" });
      }
      const persisted = persistableInstanceConfigs(deps.cfg);
      const [detected, statuses] = await Promise.all([(deps.discover ?? discoverAi)(persisted, folder ?? undefined), deps.describe?.()]);
      const found = statuses ? includeProviderCandidates(detected, persisted, statuses, !folder) : detected;
      for (const [id, value] of candidates) if (Date.now() - value.at > 30 * 60_000) candidates.delete(id);
      for (const item of found) candidates.set(item.candidate.id, { at: Date.now(), item });
      return json(res, 200, { candidates: found.map(v => v.candidate), drivers });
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
    const botId = `auto-bot-${adaptationHash([instanceId, model ?? "default"])}`;
    const prior = deps.store.bot(botId);
    if (prior) {
      if (prior.modelSelection.instanceId !== instanceId || (model && prior.modelSelection.model !== model)) return json(res, 409, { error: "This bot was reconfigured. Manage the existing bot / 此 Bot 的配置已被修改，请管理已有 Bot" });
      return json(res, 200, { bot: deps.wireBot(prior), instanceId, existing: true });
    }
    if (running.has(instanceId)) return json(res, 409, { error: "This tool is already being verified. Wait, then retry / 正在验证此工具，请稍后重试" });
    running.add(instanceId);
    const stop = new AbortController();
    const disconnected = () => { if (!res.writableEnded) stop.abort(); };
    res.on("close", disconnected);
    const registry = deps.registry?.() ?? new ProviderRegistry(BUILT_IN_DRIVERS);
    try {
      if (saved?.item.installKimi) {
        await (deps.installKimi ?? (() => installNpmEngine("@moonshot-ai/kimi-code", { cli: "kimi", version: "2.8.1" })))();
        saved.item.installKimi = false;
        saved.item.candidate.installsRuntime = false;
        if (stop.signal.aborted) return;
      }
      // Verification must use the same routed credentials as normal provider calls.
      // Keep the materialized secrets out of persisted instance settings and scan responses.
      const runtimeConfig = existing ? instanceConfigs(deps.cfg)[instanceId] : config;
      const runtimeIdentity = aiConfigIdentity(runtimeConfig);
      await registry.load({ [instanceId]: runtimeConfig });
      const instance = registry.get(instanceId);
      if (!instance) return json(res, 422, { error: "The AI driver could not start / AI 驱动无法启动" });
      const selectedModel = model || instance.models.default;
      const checked = await (deps.check ?? checkEngine)(instance, { timeoutMs: 60_000, model: selectedModel || undefined, signal: stop.signal });
      if (stop.signal.aborted) return;
      if (checked.ok !== true) return json(res, 422, { error: "error" in checked ? checked.error : "This engine cannot verify a reply / 此引擎不支持回复验证", check: checked });
      if (deps.busy.get()) return json(res, 409, { error: "Provider settings are being updated. Retry / 设置正在更新，请重试" });
      deps.busy.set(true);
      try {
        const instances = persistableInstanceConfigs(deps.cfg);
        // Another settings operation may have changed this account during verification.
        if (existing && (!instances[instanceId] || aiConfigIdentity(instances[instanceId]) !== identity)) return json(res, 409, { error: "Configuration changed during verification. Scan again / 配置已变化，请重新扫描" });
        if (existing && aiConfigIdentity(instanceConfigs(deps.cfg)[instanceId]) !== runtimeIdentity) return json(res, 409, { error: "Provider credentials changed during verification. Scan again / 验证期间提供方凭据发生变化，请重新扫描" });
        if (!existing) {
          if (instances[instanceId] && aiConfigIdentity(instances[instanceId]) !== identity) return json(res, 409, { error: "Instance conflict" });
          instances[instanceId] = config;
          await deps.persist(instanceId, instances);
        }
        if (stop.signal.aborted) return;
        // Reuse all normal limits/defaults/validation and side effects, with a durable deterministic bot id.
        return await deps.createBot({ ...ctx, path: "/api/bots", readBody: async () => ({ id: botId, name: input.name, modelSelection: { instanceId, model: selectedModel || null } }), json: (response, status, body) => json(response, status, { ...(body as object), instanceId, verified: true }) });
      } finally { deps.busy.set(false); }
    } catch (error) {
      if (!stop.signal.aborted) return json(res, 400, { error: redactSecretsInText(error instanceof Error ? error.message : String(error)).slice(0, 1000), instanceId });
    } finally {
      res.off("close", disconnected);
      try { await registry.disposeAll(); } finally { running.delete(instanceId); }
    }
  };
}
