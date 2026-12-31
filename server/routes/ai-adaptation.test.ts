import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAiAdaptationRoutes, type AiAdaptationDeps } from "./ai-adaptation.ts";
import { adaptationHash } from "../ai-adaptation.ts";
import { dispatchRoutes } from "./table.ts";
import { json, readBody } from "../harness/http.ts";
import type { RequestAuth } from "../request-auth.ts";
import type { AppConfig } from "../config.ts";

const servers: Server[] = [];
afterEach(async () => { await Promise.all(servers.splice(0).map(s => new Promise<void>(r => { s.closeAllConnections(); s.close(() => r()); }))); });
const candidate = { candidate: { id: "fixture", name: "Fixture", driver: "customAcp", location: "fixture acp", source: "cli" as const, selectable: true }, config: { driver: "customAcp", config: { cli: "fixture acp" } } };
it("invalidates removed candidates by source without discarding untouched discoveries",async()=>{
 let results:any[]=[candidate,{...candidate,candidate:{...candidate.candidate,id:"service",source:"local-api"}}];const f=await fixture({discover:async()=>results,describe:async()=>[]});
 const first=await (await fetch(f.base)).json() as any;expect(first.diagnostics).toContainEqual(expect.objectContaining({source:"providers",state:"ok"}));
 results=[];await fetch(f.base+"?source=local-api");expect((await f.post({candidateId:"service",name:"Gone"})).status).toBe(409);expect((await f.post({candidateId:"fixture",name:"Kept"})).status).toBe(201);
 await fetch(f.base+"?source=local-tools");expect((await f.post({candidateId:"fixture",name:"Gone"})).status).toBe(409);
});
it("prevents a slow older scan from resurrecting removed candidates",async()=>{
 let resolve!: (value:any[])=>void;let began!:()=>void;const started=new Promise<void>(r=>began=r);let n=0;const f=await fixture({discover:async()=>{if(n++===0){began();return new Promise(r=>resolve=r)}return []}});
 const old=fetch(f.base);await started;expect((await fetch(f.base)).status).toBe(200);resolve([candidate]);expect((await old).status).toBe(409);expect((await f.post({candidateId:"fixture",name:"Old"})).status).toBe(409);
});
it("does not replace the displayed candidates after a cancelled scan finishes",async()=>{
 let finish!:(value:typeof candidate[])=>void;let entered!:()=>void;
 const started=new Promise<void>(resolve=>entered=resolve);let calls=0;
 const f=await fixture({discover:async()=>{if(calls++===0)return [candidate];entered();return new Promise(resolve=>finish=resolve);}});
 await fetch(f.base);
 const closed=new Promise<void>(resolve=>servers.at(-1)!.once('request',(_req,res)=>res.once('close',resolve)));
 const controller=new AbortController();const pending=fetch(f.base,{signal:controller.signal}).catch(()=>undefined);
 await started;controller.abort();await pending;await closed;finish([]);
 await new Promise(resolve=>setImmediate(resolve));
 expect((await f.post({candidateId:'fixture',name:'Still displayed'})).status).toBe(201);
});
it("retries local services independently of provider status and rejects unknown sources",async()=>{
 const discover=vi.fn(async()=>[]);const describe=vi.fn(async()=>[]);const f=await fixture({discover,describe});
 expect((await fetch(f.base+"?source=local-api")).status).toBe(200);
 expect(discover).toHaveBeenCalledWith(expect.any(Object),undefined,expect.any(Function),"local-api");expect(describe).not.toHaveBeenCalled();
 expect((await fetch(f.base+"?source=unknown")).status).toBe(400);expect(discover).toHaveBeenCalledTimes(1);
});

it("keeps local discoveries when provider status fails and returns repair diagnostics", async () => {
 const f=await fixture({describe:async()=>{throw Error("private credential failure");}});
 const response=await fetch(f.base); const value=await response.json() as any;
 expect(response.status).toBe(200); expect(value.candidates).toHaveLength(1);
 expect(value.diagnostics).toContainEqual(expect.objectContaining({source:"providers",state:"failed"}));
 expect(JSON.stringify(value)).not.toContain("private credential");
});
it("returns partial discoveries when provider status never resolves",async()=>{
 const f=await fixture({describe:()=>new Promise(()=>{}),statusTimeoutMs:20});
 const response=await fetch(f.base);const value=await response.json() as any;
 expect(response.status).toBe(200);expect(value.candidates).toHaveLength(1);expect(value.diagnostics).toContainEqual(expect.objectContaining({source:"providers",state:"failed"}));
});

it("verifies the exact configured API account with routed workspace credentials without persisting or exposing them", async () => {
  const cfg: AppConfig = { instances: { first: { driver: "groq" }, second: { driver: "groq" } }, groq: { key: "coverage-secret" } };
  const load = vi.fn(async () => {});
  const f = await fixture({ cfg, discover: async () => [], describe: async () => ["first", "second"].map(instanceId => ({ instanceId, displayName: instanceId, snapshot: { state: "available", authenticated: true }, models: { options: [{ id: "chosen" }] } })),
    registry: () => ({ load, get: () => ({ instanceId: "second", models: { default: "chosen", options: [] } }) as never, disposeAll: async () => {} }) });
  const scan = await (await fetch(f.base)).json() as any;
  expect(JSON.stringify(scan)).not.toContain("coverage-secret");
  const selected = scan.candidates.find((c: any) => c.setupInstanceId === "second");
  const response = await f.post({ candidateId: selected.id, name: "Second account" });
  expect(response.status).toBe(201);
  expect((await response.json() as any).instanceId).toBe("second");
  expect(load).toHaveBeenCalledWith({ second: expect.objectContaining({ environment: { GROQ_API_KEY: "coverage-secret" } }) });
  expect(f.persist).not.toHaveBeenCalled();
  expect(cfg.instances!.second.environment).toBeUndefined();
});

it("rejects disabled setup rows even if a caller bypasses the checkbox", async () => {
  const f = await fixture({ discover: async () => [{ ...candidate, candidate: { ...candidate.candidate, selectable: false, reason: "needs-setup" } }] });
  await fetch(f.base); expect((await f.post({ candidateId: "fixture", name: "No key" })).status).toBe(422);
  expect(f.check).not.toHaveBeenCalled(); expect(f.create).not.toHaveBeenCalled();
});

it("refuses creating a Bot if workspace credentials change during verification", async () => {
  const cfg: AppConfig = { instances: { groq: { driver: "groq" } }, groq: { key: "before" } };
  const f = await fixture({ cfg, discover: async () => [{ ...candidate, instanceId: "groq", config: { driver: "groq" } }],
    check: async () => { cfg.groq!.key = "after"; return { ok: true }; } });
  await fetch(f.base); expect((await f.post({ candidateId: "fixture", name: "Changed" })).status).toBe(409);
  expect(f.create).not.toHaveBeenCalled(); expect(f.persist).not.toHaveBeenCalled();
});
async function fixture(extra: Partial<AiAdaptationDeps> = {}, auth: RequestAuth = { kind: "loopback", scopes: ["admin"] }) {
  const cfg: AppConfig = { instances: {} }; const bots = new Map<string, any>();
  const check = vi.fn<NonNullable<AiAdaptationDeps["check"]>>(async () => ({ ok: true as const })); const persist = vi.fn(async (_id, instances) => { cfg.instances = instances; });
  const create = vi.fn(async (ctx) => { const body = await ctx.readBody(ctx.req); const bot = { ...body, id: body.id }; bots.set(bot.id, bot); ctx.json(ctx.res, 201, { bot }); });
  const dispose = vi.fn(async () => {});
  const handler = createAiAdaptationRoutes({ cfg, hosted: false, busy: (() => { let busy = false; return { get: () => busy, set: (v: boolean) => { busy = v; } }; })(), store: { bot: (id: string) => bots.get(id) }, wireBot: b => b as never, persist,
    createBot: create, discover: async () => [candidate], check,
    registry: () => ({ load: async () => {}, get: () => ({ instanceId: "test", models: { default: "test-model", options: [] } }) as never, disposeAll: dispose }), ...extra });
  const server = createServer(async (req, res) => { try { const url = new URL(req.url!, "http://localhost"); if (!await dispatchRoutes([handler], { req, res, url, path: url.pathname, method: req.method!, auth, json, readBody })) json(res, 404, {}); } catch(e) { json(res, 500, { error: String(e) }); } });
  servers.push(server); await new Promise<void>(r => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/ai-adaptation`;
  const post = (body: object) => fetch(base, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { cfg, bots, check, persist, create, dispose, base, post };
}
describe("AI adaptation transaction", () => {
  it("rechecks a reused bot and preserves it when its account can no longer answer", async () => {
    const f = await fixture(); await fetch(f.base);
    const body = { candidateId: "fixture", name: "Existing" };
    expect((await f.post(body)).status).toBe(201);
    f.check.mockResolvedValueOnce({ ok: false, reason: "signed_out", error: "Sign in again" });
    const failed = await f.post(body);
    expect(failed.status).toBe(422);
    const rejected = await failed.json() as { latestCheck?: unknown };
    expect(rejected).toMatchObject({ check: { ok: false, reason: "signed_out" },
      latestCheck: { model: "test-model", ok: false, reason: "signed_out", state: "historical" } });
    expect(rejected.latestCheck).not.toHaveProperty("fingerprint");
    expect(f.bots.size).toBe(1); expect(f.create).toHaveBeenCalledOnce();
    expect(await (await f.post(body)).json()).toMatchObject({ existing: true, verified: true,
      latestCheck: { model: "test-model", ok: true, state: "historical" } });
    expect(f.create).toHaveBeenCalledOnce();
  });
  it("installs only after selection, then verifies; install failure cannot create a Bot", async () => {
    const installKimi = vi.fn(async () => {});
    const f = await fixture({ discover: async () => [{ ...candidate, installKimi: true }], installKimi });
    await fetch(f.base); expect(installKimi).not.toHaveBeenCalled();
    expect((await f.post({ candidateId: "fixture", name: "Kimi" })).status).toBe(201);
    expect(installKimi).toHaveBeenCalledTimes(1); expect(f.check).toHaveBeenCalledOnce();
    const g = await fixture({ discover: async () => [{ ...candidate, installKimi: true }], installKimi: async () => { throw Error("download failed"); } });
    await fetch(g.base); expect((await g.post({ candidateId: "fixture", name: "Kimi" })).status).toBe(400);
    expect(g.check).not.toHaveBeenCalled(); expect(g.persist).not.toHaveBeenCalled(); expect(g.create).not.toHaveBeenCalled();
  });
  it("scans without calling models or saving, then verifies before creating and reuses after retry", async () => {
    const f = await fixture(); const scan = await (await fetch(f.base)).json() as { candidates: unknown };
    expect(scan.candidates).toEqual([candidate.candidate]); expect(JSON.stringify(scan)).not.toContain('"config":');
    expect(f.check).not.toHaveBeenCalled(); expect(f.persist).not.toHaveBeenCalled();
    const body = { candidateId: "fixture", name: "My bot", model: "chosen" };
    const first = await f.post(body); expect(first.status).toBe(201); const result = await first.json() as { bot: { modelSelection: { model: string } } };
    expect(f.check.mock.calls[0]?.[1]).toMatchObject({ model: "chosen" });
    expect(result.bot.modelSelection.model).toBe("chosen"); expect(f.bots.size).toBe(1);
    expect((await (await f.post(body)).json() as { existing: boolean }).existing).toBe(true);
    expect(f.check).toHaveBeenCalledTimes(2); expect(f.persist).toHaveBeenCalledTimes(1); expect(f.create).toHaveBeenCalledTimes(1);
  });
  it("keeps an installed Kimi runtime for authentication retries without reinstalling", async () => {
    const installKimi = vi.fn(async () => {});
    const f = await fixture({ discover: async () => [{ ...candidate, candidate: { ...candidate.candidate }, installKimi: true }], installKimi,
      check: async () => ({ ok: false, error: "subscription unavailable" }) });
    await fetch(f.base);
    for (let i = 0; i < 2; i++) expect((await f.post({ candidateId: "fixture", name: "Kimi" })).status).toBe(422);
    expect(installKimi).toHaveBeenCalledOnce(); expect(f.create).not.toHaveBeenCalled(); expect(f.persist).not.toHaveBeenCalled();
  });
  it("never saves or creates a bot on failed verification", async () => {
    const f = await fixture({ check: vi.fn(async () => ({ ok: false, error: "Authentication required" })) });
    await fetch(f.base); expect((await f.post({ candidateId: "fixture", name: "Bot" })).status).toBe(422);
    expect(f.persist).not.toHaveBeenCalled(); expect(f.create).not.toHaveBeenCalled(); expect(f.dispose).toHaveBeenCalled();
  });
  it("supports a manual compatible API and keeps secrets off scan responses", async () => {
    const f = await fixture(); const response = await f.post({ name: "Local", manual: { name: "Local", driver: "openai-compat", url: "http://127.0.0.1:1234/v1", model: "local-model", key: "secret-test" } });
    expect(response.status).toBe(201); expect(Object.entries(f.cfg.instances!).find(([id]) => id.startsWith("auto-ai-"))?.[1].driver).toBe("openai-compat");
    expect(await (await fetch(f.base)).text()).not.toContain("secret-test");
  });
  it("rejects missing candidates, invalid manual data, service and remote callers", async () => {
    const f = await fixture(); expect((await f.post({ candidateId: "missing", name: "Bot" })).status).toBe(409);
    expect((await f.post({ name: "Bot", manual: { name: "Bot", driver: "customAcp", cli: "bad\ncommand" } })).status).toBe(400);
    const service = await fixture({}, { kind: "loopback", scopes: ["admin"], trust: "service" }); expect((await fetch(service.base)).status).toBe(403);
    expect((await fetch(f.base, { headers: { "x-forwarded-for": "1.2.3.4" } })).status).toBe(403);
  });
  it("serializes same-engine requests and allows retry when bot creation fails", async () => {
    let release!: () => void; const held = new Promise<void>(r => { release = r; }); let entered!: () => void;
    const began = new Promise<void>(r => { entered = r; });
    const f = await fixture({ check: async () => { entered(); await held; return { ok: true }; } }); await fetch(f.base);
    const first = f.post({ candidateId: "fixture", name: "One" }); await began;
    expect((await f.post({ candidateId: "fixture", name: "Two" })).status).toBe(409); release(); expect((await first).status).toBe(201); expect(f.bots.size).toBe(1);
    let attempt = 0;
    const g = await fixture({ createBot: async ctx => { attempt++; ctx.json(ctx.res, attempt === 1 ? 409 : 201, attempt === 1 ? { error: "capacity" } : { bot: { id: "done" } }); } }); await fetch(g.base);
    expect((await g.post({ candidateId: "fixture", name: "Bot" })).status).toBe(409);
    expect((await g.post({ candidateId: "fixture", name: "Bot" })).status).toBe(201); expect(g.persist).toHaveBeenCalledTimes(1);
    expect(g.check).toHaveBeenCalledOnce();
  });
});

it("rejects relative directories and forwards a selected directory to discovery", async () => {
  const discover = vi.fn(async () => [candidate]);
  const f = await fixture({ discover });
  expect((await fetch(f.base + "?folder=relative")).status).toBe(400);
  expect(discover).not.toHaveBeenCalled();
  expect((await fetch(f.base + "?folder=" + encodeURIComponent(process.cwd()))).status).toBe(200);
  expect(discover.mock.calls[0]).toEqual([expect.any(Object), process.cwd(), expect.any(Function)]);
});

it("keeps verification, persistence and creation outcomes separate, and never trusts an expired retry", async () => {
  const f = await fixture();
  await fetch(f.base);
  const body = { candidateId: "fixture", name: "One", model: "one" };
  f.create.mockImplementationOnce(async ctx => { ctx.json(ctx.res, 409, { error: "capacity" }); });
  const failed = await (await f.post(body)).json();
  expect(failed).toMatchObject({ phase: "create", verified: true, saved: true, error: "capacity" });
  const now = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 121000);
  try {
    const expired = await f.post({ ...body, retryCreationOnly: true });
    expect(expired.status).toBe(409);
    expect(await expired.json()).toMatchObject({ phase: "reverify" });
    expect(f.check).toHaveBeenCalledOnce();
    expect(f.create).toHaveBeenCalledOnce();
    expect((await f.post(body)).status).toBe(201);
    expect(f.check).toHaveBeenCalledTimes(2);
  } finally { now.mockRestore(); }
});

it("requires a new check for changed credentials or models and never stores or echoes the submitted key on failure", async () => {
  const f = await fixture();
  const input = (key: string, model: string) => ({ name: "API", manual: { name: "API", driver: "openai-compat", url: "http://127.0.0.1:55431/v1", model, key } });
  f.create.mockImplementationOnce(async ctx => { ctx.json(ctx.res, 409, { error: "capacity" }); });
  const a = input("fixture-key-one", "model1");
  const failure = await (await f.post(a)).text();
  expect(failure).not.toContain("fixture-key-one");
  expect(failure).not.toContain("fingerprint");
  for (const change of [input("fixture-key-two", "model1"), input("fixture-key-one", "model2")]) {
    const denied = await f.post({ ...change, retryCreationOnly: true });
    expect(denied.status).toBe(409);
    expect(f.check).toHaveBeenCalledTimes(f.create.mock.calls.length);
    expect((await f.post(change)).status).toBe(201);
  }
  expect(f.check).toHaveBeenCalledTimes(3);
});

it("does not create until the connection has really been saved", async () => {
  const f = await fixture();
  await fetch(f.base);
  f.persist.mockRejectedValueOnce(new Error("disk full"));
  const body = { candidateId: "fixture", name: "One" };
  expect(await (await f.post(body)).json()).toMatchObject({ phase: "save", verified: true, saved: false });
  expect(f.create).not.toHaveBeenCalled();
  expect((await f.post({ ...body, retryCreationOnly: true })).status).toBe(409);
  expect(f.check).toHaveBeenCalledOnce();
  expect((await f.post(body)).status).toBe(201);
});

it("invalidates a pending creation when the workspace credential changes without changing the candidate id", async () => {
  const cfg: AppConfig = { instances: { groq: { driver: "groq" } }, groq: { key: "before" } };
  const f = await fixture({ cfg, discover: async () => [{ ...candidate, instanceId: "groq", config: { driver: "groq" } }] });
  await fetch(f.base);
  const body = { candidateId: "fixture", name: "User" };
  f.create.mockImplementationOnce(async ctx => { ctx.json(ctx.res, 409, { error: "capacity" }); });
  expect((await f.post(body)).status).toBe(409);
  cfg.groq!.key = "after";
  const changed = await f.post({ ...body, retryCreationOnly: true });
  expect(changed.status).toBe(409);
  expect(await changed.json()).toMatchObject({ phase: "reverify" });
  expect(f.check).toHaveBeenCalledOnce();
  expect(f.create).toHaveBeenCalledOnce();
  expect((await f.post(body)).status).toBe(201);
  expect(f.check).toHaveBeenCalledTimes(2);
});

describe("model-specific verification and delivery retries", () => {
  const body = { candidateId: "fixture", name: "First" };
  const requestId = "91000000-a1ba-499a-914c-b44c72437f44";
  const nextRequestId = "61000000-a1ba-499a-914c-b44c72437f41";
  it.each([[undefined, "default"], ["default", undefined]] as const)(
    "does not reuse a failed creation check across %s and %s", async (first, next) => {
      const f = await fixture();
      await fetch(f.base);
      f.create.mockImplementationOnce(async ctx => { ctx.json(ctx.res, 409, { error: "capacity" }); });
      expect((await f.post({ ...body, model: first })).status).toBe(409);
      const refused = await f.post({ ...body, model: next, retryCreationOnly: true });
      expect(await refused.json()).toMatchObject({ phase: "reverify" });
      expect(f.check).toHaveBeenCalledOnce();
      expect(f.create).toHaveBeenCalledOnce();
    },
  );
  it.each([[undefined, "default"], ["default", undefined]] as const)(
    "verifies the requested model when switching directly from %s to %s", async (first, next) => {
      const f = await fixture();
      await fetch(f.base);
      f.create.mockImplementationOnce(async ctx => { ctx.json(ctx.res, 409, { error: "capacity" }); });
      expect((await f.post({ ...body, model: first })).status).toBe(409);
      const created = await f.post({ ...body, model: next });
      expect(await created.json()).toMatchObject({ bot: { modelSelection: { model: next ?? "test-model" } } });
      expect(f.check.mock.calls.map(([, options]) => options?.model)).toEqual([first ?? "test-model", next ?? "test-model"]);
      expect(f.persist).toHaveBeenCalledOnce();
    },
  );
  it("keeps automatic and literal default bots distinct without editing either bot", async () => {
    const f = await fixture();
    await fetch(f.base);
    const first = await (await f.post(body)).json() as { bot: { id: string } };
    const second = await (await f.post({ ...body, model: "default" })).json() as { bot: { id: string } };
    expect(second).toMatchObject({ bot: { modelSelection: { model: "default" } } });
    expect(first.bot.id).not.toBe(second.bot.id);
    expect(f.bots.get(first.bot.id).modelSelection.model).toBe("test-model");
    expect(f.bots.size).toBe(2);
    expect((await f.post({ ...body, model: "default" })).status).toBe(200);
    expect((await f.post(body)).status).toBe(200);
  });
  it.each(["default", "test-model"])("keeps the legacy %s bot and checks the other selection independently", async model => {
    const f = await fixture();
    const instanceId = "existing-provider";
    f.cfg.instances = { [instanceId]: candidate.config };
    await fetch(f.base);
    const legacyId = `auto-bot-${adaptationHash([instanceId, "default"])}`;
    const legacyBot = { id: legacyId, name: "Original", modelSelection: { instanceId, model } };
    f.bots.set(legacyId, structuredClone(legacyBot));
    const automatic = model !== "default";
    const matching = await f.post({ ...body, model: automatic ? undefined : "default" });
    expect(await matching.json()).toMatchObject({ existing: true, bot: legacyBot });
    const otherModel = automatic ? "default" : "test-model";
    const other = await f.post({ ...body, model: automatic ? "default" : undefined });
    expect(other.status).toBe(201);
    expect(await other.json()).toMatchObject({ bot: { modelSelection: { instanceId, model: otherModel } } });
    expect(f.check.mock.calls.map(([, options]) => options?.model)).toEqual([model, otherModel]);
    expect(f.bots.get(legacyId)).toEqual(legacyBot);
    expect(f.create).toHaveBeenCalledOnce();
    expect(f.persist).not.toHaveBeenCalled();
  });
  it("keeps new selections separate even when the provider default is literally default", async () => {
    const f = await fixture({
      registry: () => ({ load: async () => {}, get: () => ({ models: { default: "default", options: [] } }) as never, disposeAll: async () => {} }),
    });
    await fetch(f.base);
    const literal = { ...body, model: "default" };
    for (const [submit, status] of [[body, 201], [literal, 201], [body, 200], [literal, 200]] as const) {
      expect((await f.post(submit)).status).toBe(status);
    }
    expect(f.bots.size).toBe(2);
    expect(f.persist).toHaveBeenCalledOnce();
  });
  it("returns committed results for the same submission only, including a second lost response", async () => {
    const f = await fixture();
    await fetch(f.base);
    const submit = { ...body, requestId };
    expect((await f.post(submit)).status).toBe(201);
    for (let index = 0; index < 2; index++) {
      const retry = await f.post({ ...submit, retryCreationOnly: true });
      expect(await retry.json()).toMatchObject({ existing: true, verified: true, bot: { name: body.name } });
    }
    expect(f.check).toHaveBeenCalledOnce();
    expect(f.create).toHaveBeenCalledOnce();
    expect((await f.post({ ...body, requestId: nextRequestId })).status).toBe(200);
    expect(f.check).toHaveBeenCalledTimes(2);
    expect((await f.post({ ...body, requestId: nextRequestId, retryCreationOnly: true })).status).toBe(200);
    expect(f.check).toHaveBeenCalledTimes(2);
  });
  it("never replays a committed submission into a missing bot or fresh verification", async () => {
    const f = await fixture();
    await fetch(f.base);
    const submit = { ...body, requestId };
    expect((await f.post(submit)).status).toBe(201);
    f.bots.clear();
    expect(await (await f.post({ ...submit, retryCreationOnly: true })).json()).toMatchObject({ phase: "reverify" });
    expect(f.create).toHaveBeenCalledOnce();
    expect(f.check).toHaveBeenCalledOnce();
  });
  it("rejects a mismatched retry without consuming the original submission", async () => {
    const f = await fixture();
    await fetch(f.base);
    const submit = { ...body, requestId };
    expect((await f.post(submit)).status).toBe(201);
    const wrong = await f.post({ ...body, requestId: nextRequestId, retryCreationOnly: true });
    expect(await wrong.json()).toMatchObject({ phase: "reverify" });
    expect((await f.post({ ...submit, retryCreationOnly: true })).status).toBe(200);
    expect(f.check).toHaveBeenCalledOnce();
    expect(f.create).toHaveBeenCalledOnce();
  });
  it.each(["expired", "replaced"])("does not acknowledge a submission that was %s", async reason => {
    const f = await fixture();
    await fetch(f.base);
    const submit = { ...body, requestId };
    const created = await (await f.post(submit)).json() as { bot: { id: string } };
    if (reason === "replaced") f.bots.get(created.bot.id).threadId = "replacement";
    const now = vi.spyOn(Date, "now").mockReturnValue(Date.now() + (reason === "expired" ? 121000 : 0));
    try {
      const stale = await f.post({ ...submit, retryCreationOnly: true });
      expect(await stale.json()).toMatchObject({ phase: "reverify" });
      expect(f.check).toHaveBeenCalledOnce();
      expect(f.create).toHaveBeenCalledOnce();
    } finally { now.mockRestore(); }
  });
});
