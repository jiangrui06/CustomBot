import { createElement, use } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { StoreProvider } from "./store";
import { StoreSourceContext, type StoreSource } from "./store-context";

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function controls() {
  let store!: StoreSource;
  function Capture() { store = use(StoreSourceContext)!; return null; }
  renderToStaticMarkup(createElement(StoreProvider, null, createElement(Capture)));
  return store;
}

function pendingRefreshes() {
  const pending: Array<(response: Response) => void> = [];
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => pending.push(resolve))));
  const store = controls();
  const respond = (index: number, models: Record<string, string>) => pending[index]!(Response.json({
    instances: Object.entries(models).map(([instanceId, id]) => ({
      instanceId, driverKind: "openai-compat", displayName: instanceId,
      snapshot: { state: "available" }, models: { default: id, options: [{ id, label: id }] },
    })),
  }));
  const shown = () => Object.fromEntries(store.getState().instances.map((entry) => [entry.instanceId, entry.models.default]));
  const ready = store.refreshInstances();
  respond(0, { a: "a0", b: "b0" });
  return { store, ready, respond, shown, pending };
}

it.each([true, false])("retains both targeted lists when providers refresh concurrently (reverse=%s)", async (reverse) => {
  const { store, ready, respond, shown } = pendingRefreshes();
  await ready;
  const a = store.refreshModels("a"), b = store.refreshModels("b");
  const finishA = () => { respond(1, { a: "a1", b: "b0" }); return a; };
  const finishB = () => { respond(2, { a: "a0", b: "b1" }); return b; };
  if (reverse) { await finishB(); await finishA(); }
  else { await finishA(); await finishB(); }
  expect(shown()).toEqual({ a: "a1", b: "b1" });
});

it("ignores a superseded response without reporting a successful refresh", async () => {
  const { store, ready, respond, shown } = pendingRefreshes();
  await ready;
  const old = store.refreshModels("a"), latest = store.refreshModels("a");
  respond(2, { a: "a2", b: "b0" });
  await latest;
  respond(1, { a: "a1", b: "b0" });
  await expect(old).resolves.toBe("superseded");
  expect(shown()).toEqual({ a: "a2", b: "b0" });
});

it("rejects a response missing the requested model list and keeps the last good snapshot", async () => {
  const { store, ready, respond, shown } = pendingRefreshes();
  await ready;
  const update = store.refreshModels("a");
  respond(1, { b: "b0" });
  await expect(update).rejects.toThrow("Couldn't get the status of your AIs");
  expect(shown()).toEqual({ a: "a0", b: "b0" });
});

function deniedResponse(status = 502) {
  return Response.json({
    ...(status === 502 ? { code: "key_rejected", error: "Provider refused the key" } : {}),
    instances: ["a", "b"].map((instanceId) => ({
      instanceId, driverKind: "openai-compat", access: "api", displayName: instanceId,
      snapshot: { state: "available", authenticated: false }, models: { default: "", options: [] },
    })),
  }, { status });
}

it.each([502, 200])("applies only the refused account and rejects its refresh (HTTP %i)", async (status) => {
  const { store, ready, pending, respond, shown } = pendingRefreshes();
  await ready;
  const failure = store.refreshModels("a");
  const other = store.refreshModels("b");
  respond(2, { b: "b2" });
  await other;
  pending[1]!(deniedResponse(status));
  await expect(failure).rejects.toMatchObject({ body: { code: "key_rejected" } });
  expect(store.getState().instances[0]?.snapshot.authenticated).toBe(false);
  expect(shown()).toEqual({ a: "", b: "b2" });
  const retry = store.refreshModels("a");
  respond(3, { a: "a3" });
  await retry;
  expect(shown()).toEqual({ a: "a3", b: "b2" });
});

it("does not revive a refusal after replacing a key while a previous refresh was in flight", async () => {
  const { store, ready, pending, respond, shown } = pendingRefreshes();
  await ready;
  const failure = store.refreshModels("a");
  pending[1]!(deniedResponse());
  await expect(failure).rejects.toThrow();
  const old = store.refreshModels("a");
  const afterSave = store.refreshInstances();
  respond(3, { a: "saved", b: "b0" });
  await afterSave;
  pending[2]!(deniedResponse());
  await expect(old).resolves.toBe("superseded");
  expect(shown()).toEqual({ a: "saved", b: "b0" });
});

it.each(["success", "denied", "network"])("discards %s from a replaced connection even when both keys are present", async outcome => {
  const { store, ready, pending, shown } = pendingRefreshes();
  await ready;
  const initial = store.getState().instances[0]!;
  const prior = { ...initial, connectionRevision: "before" };
  store.dispatch({ type: "instances", instances: [prior] });
  const old = store.refreshModels("a");
  const current = store.refreshInstances();
  pending[2]!(Response.json({ instances: [{ ...prior, connectionRevision: "now", models: { ...prior.models, default: "new" } }] }));
  await current;
  pending[1]!(outcome === "success" ? Response.json({ instances: [prior] }) :
    outcome === "denied" ? deniedResponse() : Response.json({ error: "offline" }, { status: 503 }));
  await expect(old).resolves.toBe("superseded");
  expect(shown()).toEqual({ a: "new" });
  expect(store.getState().instances[0]?.connectionRevision).toBe("now");
});

it("keeps a settings replacement when a stale whole-list read completes and still updates other providers", async () => {
  const { store, ready, respond, shown } = pendingRefreshes();
  await ready;
  const [a, b] = store.getState().instances;
  const before = { ...a!, connectionRevision: "before" };
  store.dispatch({ type: "instances", instances: [before, b!] });
  const old = store.refreshInstances();
  store.dispatch({ type: "instances", instances: [{ ...before, connectionRevision: "now", models: { ...before.models, default: "new" } }, b!] });
  respond(1, { a: "stale", b: "b1" });
  await old;
  expect(shown()).toEqual({ a: "new", b: "b1" });
});

it("accepts the new connection when its status read returns just after an old model refresh", async () => {
  const { store, ready, pending, shown } = pendingRefreshes();
  await ready;
  const before = { ...store.getState().instances[0]!, connectionRevision: "before" };
  store.dispatch({ type: "instances", instances: [before] });
  const old = store.refreshModels("a");
  const status = store.refreshInstances({ cached: true });
  pending[1]!(Response.json({ instances: [before] }));
  await old;
  pending[2]!(Response.json({ instances: [{ ...before, connectionRevision: "now", models: { ...before.models, default: "new" } }] }));
  await status;
  expect(shown()).toEqual({ a: "new" });
});

it("reports a current refusal even though its own update advances the connection revision", async () => {
  const { store, ready, pending } = pendingRefreshes();
  await ready;
  store.dispatch({ type: "instances", instances: [{ ...store.getState().instances[0]!, connectionRevision: "before" }] });
  const latest = store.refreshModels("a");
  const denied = await deniedResponse().json();
  denied.instances[0].connectionRevision = "rejected";
  pending[1]!(Response.json(denied, { status: 502 }));
  await expect(latest).rejects.toMatchObject({ body: { code: "key_rejected" } });
  expect(store.getState().instances[0]?.connectionRevision).toBe("rejected");
});

it("does not take a failed network read as a credential verdict", async () => {
  const { store, ready, pending, shown } = pendingRefreshes();
  await ready;
  const failure = store.refreshModels("a");
  const { instances } = await deniedResponse().json();
  pending[1]!(Response.json({ error: "offline", instances }, { status: 502 }));
  await expect(failure).rejects.toThrow("offline");
  expect(shown()).toEqual({ a: "a0", b: "b0" });
});

it("ignores a late error and allows a retry after the latest request fails", async () => {
  const { store, ready, respond, shown, pending } = pendingRefreshes();
  await ready;
  const old = store.refreshModels("a"), latest = store.refreshModels("a");
  pending[2]!(Response.json({ error: "latest failure" }, { status: 503 }));
  await expect(latest).rejects.toThrow("latest failure");
  pending[1]!(Response.json({ error: "earlier failure" }, { status: 503 }));
  await expect(old).resolves.toBe("superseded");
  const retry = store.refreshModels("a");
  respond(3, { a: "a3" });
  await retry;
  expect(shown()).toEqual({ a: "a3", b: "b0" });
});

it("applies a delayed status read without rolling back a refreshed model list", async () => {
  const { store, ready, respond, shown } = pendingRefreshes();
  await ready;
  const background = store.refreshInstances({ cached: true });
  const update = store.refreshModels("a");
  respond(2, { a: "a1", b: "b0" });
  await update;
  respond(1, { a: "a0", b: "b1" });
  await background;
  expect(shown()).toEqual({ a: "a1", b: "b1" });
});

it("does not restore a removed connection from an old response", async () => {
  const { store, ready, respond, shown } = pendingRefreshes();
  await ready;
  const update = store.refreshModels("a");
  const snapshot = store.refreshInstances();
  respond(2, { b: "b0" });
  await snapshot;
  respond(1, { a: "a1", b: "b0" });
  await expect(update).resolves.toBe("superseded");
  expect(shown()).toEqual({ b: "b0" });
});

it("honors a removal dispatched directly from the settings page during a refresh", async () => {
  const { store, ready, respond, shown } = pendingRefreshes();
  await ready;
  const update = store.refreshModels("a");
  store.dispatch({ type: "instances", instances: store.getState().instances.filter((item) => item.instanceId !== "a") });
  respond(1, { a: "a1", b: "b0" });
  await expect(update).resolves.toBe("superseded");
  expect(shown()).toEqual({ b: "b0" });
});

it("reports an explicit refresh failure while background refresh stays safe", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("fixture offline")));
  const store = controls();
  await expect(store.refreshInstances({ reportErrors: true })).rejects.toThrow("fixture offline");
  await expect(store.refreshInstances()).resolves.toBeUndefined();
});

it("shares an in-flight probe and permits a fresh retry after failure", async () => {
  let reject!: (error: Error) => void;
  const request = vi.fn().mockImplementationOnce(() => new Promise((_resolve, fail) => { reject = fail; }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ instances: [] })));
  vi.stubGlobal("fetch", request);
  const store = controls();
  const background = store.refreshInstances();
  const explicit = expect(store.refreshInstances({ reportErrors: true })).rejects.toThrow("fixture offline");
  const concurrentRequests = request.mock.calls.length;
  reject(new Error("fixture offline"));
  await Promise.all([background, explicit]);
  expect(concurrentRequests).toBe(1);
  await store.refreshInstances({ reportErrors: true });
  expect(request).toHaveBeenCalledTimes(2);
});

it("rejects a malformed status response instead of replacing the last list", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}")));
  await expect(controls().refreshInstances({ reportErrors: true })).rejects.toThrow("Couldn't get the status of your AIs");
});

it("releases a hung shared probe after its bounded timeout so retry can work", async () => {
  const timeout = new AbortController();
  const timer = vi.spyOn(AbortSignal, "timeout").mockReturnValueOnce(timeout.signal);
  vi.stubGlobal("fetch", vi.fn().mockImplementationOnce((_path, init: RequestInit) => new Promise((_resolve, reject) => {
    init.signal!.addEventListener("abort", () => reject(init.signal!.reason), { once: true });
  })).mockResolvedValueOnce(new Response(JSON.stringify({ instances: [] }))));
  const store = controls();
  const request = expect(store.refreshInstances({ reportErrors: true })).rejects.toThrow("fixture timeout");
  expect(timer).toHaveBeenCalledWith(120_000);
  timeout.abort(new Error("fixture timeout"));
  await request;
  await expect(store.refreshInstances({ reportErrors: true })).resolves.toBeUndefined();
});
