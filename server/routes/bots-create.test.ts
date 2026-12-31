// Where a new bot works when nothing names a place: the route takes the place newBotComputer gives (This computer on the
// desktop app), while a request, the New bot defaults, Approve for me, or a server without it keep their own.
import { rmSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { WireBot } from "../../shared/wire.ts";
import { OwnedFile } from "../atomic.ts";
import { creationRollbackTag } from "../bot-creation-guard.ts";
import { threadNotesPath, writeMemoryDoc } from "../memory-store.ts";
import { ensureWorkspace } from "../workspace.ts";
import { DATA_DIR, type AppConfig } from "../config.ts";
import type { ModelSelection } from "../contracts.ts";
import { BOTS_FILE } from "../registry-store.ts";
import type { RequestAuth } from "../request-auth.ts";
import { Store, type BotRecord } from "../store.ts";
import { createBotCreateRoutes, type BotCreateRouteDeps } from "./bots-create.ts";
import { PASS, type RouteContext } from "./table.ts";

const sonnet: ModelSelection = { instanceId: "claude", model: "claude-sonnet-5" };

beforeEach(() => {
  rmSync(DATA_DIR, { recursive: true, force: true });
});

function fixture(options: { newBotComputer?: BotCreateRouteDeps["newBotComputer"]; cfg?: Partial<AppConfig> } = {}) {
  const store = new Store(() => sonnet);
  const asked: ModelSelection[] = [];
  const deps = {
    store,
    cfg: { ...options.cfg } as AppConfig,
    presetStore: { resolve: () => null },
    orgInstallStatuses: () => new Map(),
    hostedWorkspace: false,
    hostedFullAccessRefusal: "",
    desktopManaged: true,
    maxWorkspaceBots: 100,
    paused: () => false,
    cloudOwnerKey: null,
    hostedModels: null,
    cloudRoutineAuthors: null,
    routines: () => null,
    storedAvatarExists: () => false,
    defaultSelection: async () => sonnet,
    checkedModelSelection: (raw: unknown) => ({ ok: true, selection: raw as ModelSelection }),
    cloudOwnerSession: () => false,
    wireBot: (record: BotRecord) => record as unknown as WireBot,
    ...(options.newBotComputer ? { newBotComputer: (selection: ModelSelection) => { asked.push(selection); return options.newBotComputer!(selection); } } : {}),
  } as unknown as BotCreateRouteDeps;
  const handler = createBotCreateRoutes(deps);
  const send = async (body: Record<string, unknown>, operation?: string, device?: string) => {
    const sent: Array<{ status: number; body: any }> = [];
    const out = await handler({
      req: { headers: { "idempotency-key": operation } } as unknown as IncomingMessage,
      res: {} as ServerResponse,
      url: new URL("http://localhost/api/bots"),
      path: "/api/bots",
      method: "POST",
      auth: { kind: "loopback", scopes: ["admin"], companionDevice: device } as RequestAuth,
      json: ((_res: ServerResponse, status: number, response: unknown) => { sent.push({ status, body: response }); }) as RouteContext["json"],
      readBody: (async () => body) as RouteContext["readBody"],
    });
    expect(out).not.toBe(PASS);
    expect(sent).toHaveLength(1);
    return sent[0]!;
  };
  const create = async (body: Record<string, unknown>) => {
    const response = await send(body);
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    return store.bot(response.body.bot.id)!;
  };
  return { create, asked, store, send };
}

describe("retrying the New bot form", () => {
  const request = { name: "Aster", useDefaults: false };
  const key = "draft-12345678-1234-4000-8000-1234567890ab";

  it("revokes automatic rollback when only private conversation notes change in an initialized workspace", async () => {
    const f = fixture();
    const { body: { bot } } = await f.send(request, key);
    ensureWorkspace(bot.id);
    expect(creationRollbackTag(bot.id, f.store, null)).toEqual(expect.any(String));
    writeMemoryDoc(bot.id, threadNotesPath(bot.threadId), "second window notes");
    expect(creationRollbackTag(bot.id, f.store, null)).toBeUndefined();
  });

  it("returns only the original bot after simultaneous requests and a roster reload", async () => {
    const f = fixture();
    const [first, retry] = await Promise.all([f.send(request, key), f.send(request, key)]);
    expect([first.status, retry.status]).toEqual([201, 200]);
    expect(first.body.rollbackTag).toMatch(/^"[a-f0-9]{64}"$/);
    expect(retry.body.replayed).toBe(true);
    expect(retry.body.rollbackTag).toBeUndefined();
    expect(retry.body.bot.id).toEqual(first.body.bot.id);
    expect(retry.body.bot.threadId).toEqual(first.body.bot.threadId);
    const reloaded = fixture();
    const recovered = await reloaded.send(request, key);
    expect(recovered.status).toBe(200);
    expect(recovered.body.bot.id).toEqual(first.body.bot.id);
    expect(reloaded.store.bots.filter(item => item.name === "Aster")).toHaveLength(1);
    expect(JSON.stringify(reloaded.store.bots)).not.toContain(key);
  });

  it("rejects conflicting parameters, changed creator or renamed bot without creating or mutating another bot", async () => {
    const f = fixture();
    const first = await f.send(request, key);
    expect((await f.send({ ...request, name: "other" }, key)).status).toBe(409);
    expect((await f.send(request, key, "other-device")).status).toBe(409);
    f.store.patchBot(first.body.bot.id, { name: "renamed" });
    expect((await f.send(request, key)).status).toBe(409);
    expect(f.store.bot(first.body.bot.id)?.name).toBe("renamed");
    expect(f.store.bots.filter(item => item.name === "Aster")).toHaveLength(0);
  });

  it("does not conflate equal names in distinct drafts or keep a dangling receipt after rollback", async () => {
    const f = fixture();
    const a = await f.send(request, key);
    const b = await f.send(request, key.replace("90ab", "90ac"));
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(a.body.bot.id).not.toEqual(b.body.bot.id);
    f.store.deleteBot(a.body.bot.id);
    const replacement = await f.send(request, key);
    expect(replacement.status).toBe(201);
    expect(replacement.body.bot.id).not.toBe(a.body.bot.id);
    expect((await f.send(request, "bad")).status).toBe(400);
  });
});

describe("where a new bot works", () => {
  it("is This computer on the desktop app when nothing names a place, asked for the bot's own model", async () => {
    const fx = fixture({ newBotComputer: () => "local" });
    expect((await fx.create({ name: "Ada" })).computer).toBe("local");
    const other: ModelSelection = { instanceId: "openai-compat", model: "fixture-model" };
    expect((await fx.create({ name: "Bea", modelSelection: other })).computer).toBe("local");
    expect(fx.asked).toEqual([sonnet, other]);
  });

  it("keeps the place a request or the New bot defaults name, Auto included", async () => {
    const fx = fixture({ newBotComputer: () => "local" });
    expect((await fx.create({ name: "Ada", useDefaults: false, settings: { computer: "vm" } })).computer).toBe("vm");
    expect((await fx.create({ name: "Bea", useDefaults: false, settings: { computer: null } })).computer).toBeUndefined();
    const saved = fixture({ newBotComputer: () => "local", cfg: { newBotDefaults: { profile: { computer: "browser" }, memory: {}, skills: [], routines: [] } } as Partial<AppConfig> });
    expect((await saved.create({ name: "Cy" })).computer).toBe("browser");
  });

  it("stays Auto with Approve for me, and wherever newBotComputer names no place (a Cloud, a server, Linux)", async () => {
    const fx = fixture({ newBotComputer: () => "local" });
    expect((await fx.create({ name: "Ada", useDefaults: false, settings: { approvalMode: "auto" } })).computer).toBeUndefined();
    expect((await fixture({ newBotComputer: () => undefined }).create({ name: "Bea" })).computer).toBeUndefined();
    expect((await fixture().create({ name: "Cy" })).computer).toBeUndefined();
  });
});

describe("saving a new bot", () => {
  const botsFileWrites = async (run: () => unknown) => {
    const write = vi.spyOn(OwnedFile.prototype, "write");
    try {
      await run();
      return write.mock.results.filter((result, call) => result.value === true && (write.mock.contexts[call] as OwnedFile).path === BOTS_FILE).length;
    } finally {
      write.mockRestore();
    }
  };

  it("writes bots.json once for the POST and not again for a PATCH that changes nothing", async () => {
    const fx = fixture({ newBotComputer: () => "local" });
    await fx.create({ name: "Warm" });
    let bot = await fx.create({ name: "Other" });
    expect(await botsFileWrites(async () => { bot = await fx.create({ name: "Ada", modelSelection: sonnet, requireAvailableModel: true, useDefaults: false }); })).toBe(1);
    expect(await botsFileWrites(() => fx.store.patchBot(bot.id, { name: bot.name, notifications: bot.notifications }))).toBe(0);
    expect(new Store(() => sonnet).bot(bot.id)!.tasks).toEqual(fx.store.bot(bot.id)!.tasks!.map(({ busy: _busy, activity: _activity, ...task }) => expect.objectContaining(task)));
  });


  it("writes bots.json once, with the request's settings already in it", async () => {
    const fx = fixture({ newBotComputer: () => "local" });
    await fx.create({ name: "Warm" });
    const write = vi.spyOn(OwnedFile.prototype, "write");
    try {
      const bot = await fx.create({ name: "Ada", useDefaults: false, settings: { soul: "Be brief.", approvalMode: "auto", browser: false } });
      const written = write.mock.results.flatMap((result, call) => result.value === true && (write.mock.contexts[call] as OwnedFile).path === BOTS_FILE ? [write.mock.calls[call]![0]] : []);
      expect(written).toHaveLength(1);
      expect(JSON.parse(written[0]!)[0]).toMatchObject({ id: bot.id, name: "Ada", soul: "Be brief.", autoApprove: true, browser: false });
    } finally {
      write.mockRestore();
    }
  });
});
