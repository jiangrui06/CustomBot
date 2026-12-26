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
