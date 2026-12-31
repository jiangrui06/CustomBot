import { afterEach, expect, it, vi } from "vitest";
import { forgetKey, keyRejected, noteKeyRejected } from "../key-rejections.ts";
import { OpenAICompatDriver } from "./openai-compat.ts";

const url = "https://catalog.invalid/v1";
const key = "fixture-catalog";
const models = (id: string) => Response.json({ data: [{ id }] });
const create = (id: string, credential = key) => OpenAICompatDriver.create({
  instanceId: id, displayName: id, enabled: true,
  config: OpenAICompatDriver.decodeConfig({ url, key: credential, model: "pinned" }),
  environment: {},
});

afterEach(() => {
  vi.unstubAllGlobals();
  forgetKey(key);
  forgetKey("fixture-independent");
});

it("refuses the same credential on all aliases and recovers only from a valid catalog", async () => {
  let reply = () => new Response("invalid api key", { status: 401 });
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) =>
    new Headers(init.headers).get("authorization") === "Bearer fixture-independent" ? models("other") : reply());
  const a = await create("a");
  const alias = await create("alias");
  const b = await create("b", "fixture-independent");
  await Promise.all([a.refreshModels!(), alias.refreshModels!(), b.refreshModels!()]);
  expect(a.credentialRejected?.()).toBe(true);
  expect(a.models.options.map(m => m.id)).toEqual(["pinned"]);
  expect(await alias.snapshot()).toMatchObject({ authenticated: false });
  expect(await b.snapshot()).toMatchObject({ authenticated: true });
  for (const bad of [new Response("bad json"), Response.json({ data: [] }), new Response(null, { status: 503 })]) {
    reply = () => bad;
    expect(await a.refreshModels!()).toBe(false);
    expect(keyRejected(url, key)).toBe(true);
  }
  reply = () => models("restored");
  await a.refreshModels!();
  expect(await alias.snapshot()).toMatchObject({ authenticated: true });
  expect(a.models.options.map(m => m.id)).toEqual(["pinned", "restored"]);
  noteKeyRejected(url, key);
  await a.refreshModels!();
  expect(await a.snapshot()).toMatchObject({ authenticated: false });
});

it.each([401, 200])("discards an overlapping HTTP %i list after a newer result", async status => {
  let resolve!: (reply: Response) => void;
  const delayed = new Promise<Response>(done => { resolve = done; });
  const fetcher = vi.fn().mockResolvedValueOnce(models("initial"))
    .mockReturnValueOnce(delayed)
    .mockResolvedValueOnce(status === 401 ? models("current") : new Response(null, { status: 401 }));
  vi.stubGlobal("fetch", fetcher);
  const a = await create("a");
  await vi.waitFor(() => expect(a.models.options.some(m => m.id === "initial")).toBe(true));
  const older = a.refreshModels!();
  await a.refreshModels!();
  resolve(status === 401 ? new Response(null, { status }) : models("old"));
  expect(await older).toBe(false);
  expect(a.credentialRejected?.()).toBe(status === 200);
  expect(a.models.options.map(m => m.id)).toEqual(["pinned", status === 401 ? "current" : "initial"]);
});
