// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const f = vi.hoisted(() => ({ dispatch: vi.fn(), api: vi.fn() }));
vi.mock("@/state/api", async (original) => ({
  ...await original<typeof import("@/state/api")>(),
  api: f.api,
}));
vi.mock("@/state/store", async (original) => {
  const store = await original<typeof import("@/state/store")>();
  return { ...store, api: f.api, useStore: () => ({
    state: { ...store.initialState, bots: [{ id: "writer", threadId: "chat", activeLeafId: "b", messages: [
      { id: "b", role: "bot", kind: "text", text: "new branch", at: 2 },
    ], hasMore: true }] }, dispatch: f.dispatch,
  }) };
});
import { ApiError } from "@/state/api";
import { SearchResults } from "./SearchResults";
import { ChatFindBar } from "./ChatFindBar";

let host: HTMLDivElement, root: Root;
const close = vi.fn();
const hit = (id: string) => ({
  threadId: "chat", botId: "writer", messageId: id, name: "Writer", kind: "text", role: "bot", at: 1,
  snippet: id + " text", matchStart: 0, matchLength: id.length, onActivePath: id !== "a",
});
const context = (id: string) => ({
  messages: [{ id, role: "bot", kind: "text", text: id + " text", at: 1 }],
  branchLeafId: id === "a" ? "a" : "b", activeLeafId: "b", onActivePath: id !== "a",
});
const writes = () => f.api.mock.calls.filter(([, init]) => init?.method === "POST");
function type(query: string) {
  const input = host.querySelector("input")!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, query);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}
async function tick(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
}
beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  f.api.mockReset().mockImplementation(async (path: string) => {
    const params = new URL(path, "http://local").searchParams;
    if (path.startsWith("/api/search?")) return { hits: [hit(params.get("q")!)] };
    if (path.endsWith("/active-branch")) return { activeLeafId: "a" };
    return context(params.get("around")!);
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(createElement(ChatFindBar, { threadId: "chat", onClose: close })));
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
it("never activates a sibling while typing or returning to the live conversation", async () => {
  await act(async () => type("a"));
  await tick(220);
  expect(writes()).toEqual([]);
  expect(f.dispatch).not.toHaveBeenCalled();
  expect(host.querySelector('[data-search-target="a"]')?.textContent).toContain("a text");
  await act(async () => host.querySelector<HTMLButtonElement>("[data-search-return]")!.click());
  expect(close).toHaveBeenCalledOnce();
  expect(writes()).toEqual([]);
});
it("commits only an explicit continue and installs the returned leaf", async () => {
  await act(async () => type("a"));
  await tick(220);
  expect(writes()).toHaveLength(0);
  await act(async () => host.querySelector<HTMLButtonElement>("[data-search-continue]")!.click());
  expect(writes()).toHaveLength(1);
  expect(writes()[0]?.[0]).toBe("/api/bots/writer/active-branch");
  expect(JSON.parse(writes()[0]?.[1].body)).toMatchObject({ threadId: "chat", messageId: "a", expectedActiveLeafId: "b" });
  expect(f.dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "threadActive", activeLeafId: "a" }));
  expect(close).toHaveBeenCalledOnce();
});
it("aborts an older context and drops a late reply even if the transport ignores cancellation", async () => {
  const pending = Promise.withResolvers<ReturnType<typeof context>>();
  f.api.mockResolvedValueOnce({ hits: [hit("a")] }).mockReturnValueOnce(pending.promise);
  await act(async () => type("a"));
  await tick(220);
  const signal = f.api.mock.calls[1]?.[1]?.signal;
  await act(async () => type("old"));
  expect(signal?.aborted).toBe(true);
  await tick(220);
  await act(async () => pending.resolve(context("a")));
  expect(host.querySelector('[data-search-target="old"]')).not.toBeNull();
  expect(host.querySelector("[data-search-continue]")).toBeNull();
  expect(f.dispatch).not.toHaveBeenCalled();
});
it("a missing target or an older server never falls back to the latest page or another branch", async () => {
  f.api.mockResolvedValueOnce({ hits: [hit("a")] }).mockResolvedValueOnce(context("b"));
  await act(async () => type("a"));
  await tick(220);
  expect(host.querySelector('[role="alert"]')).not.toBeNull();
  expect(host.querySelector("[data-search-continue]")).toBeNull();
  expect(writes()).toHaveLength(0);
});
it("requires a fresh preview when a second window has changed the active branch", async () => {
  await act(async () => type("a"));
  await tick(220);
  f.api.mockRejectedValueOnce(new ApiError("Stale", 409, { code: "active_branch_changed" }));
  await act(async () => host.querySelector<HTMLButtonElement>("[data-search-continue]")!.click());
  expect(host.querySelector('[role="alert"]')?.textContent).not.toContain("Stale");
  expect(host.querySelector<HTMLButtonElement>("[data-search-continue]")?.disabled).toBe(true);
  expect(f.dispatch).not.toHaveBeenCalled();
  expect(close).not.toHaveBeenCalled();
  await act(async () => host.querySelector<HTMLButtonElement>('[role="alert"] button')!.click());
  expect(host.querySelector('[role="alert"]')).toBeNull();
  expect(writes()).toHaveLength(1);
});
it("sidebar results preview and return without navigating or writing", async () => {
  f.api.mockResolvedValueOnce({ hits: [hit("a")] });
  await act(async () => root.render(createElement(SearchResults, { query: "alpha", onLanded: close })));
  await tick(280);
  await act(async () => host.querySelector<HTMLButtonElement>("button")!.click());
  expect(host.querySelector('[data-search-target="a"]')).not.toBeNull();
  await act(async () => host.querySelector<HTMLButtonElement>("[data-search-return]")!.click());
  expect(host.querySelector("[data-search-preview]")).toBeNull();
  expect(host.querySelector("button mark")?.textContent).toBe("a");
  expect(f.dispatch).not.toHaveBeenCalled();
  expect(close).not.toHaveBeenCalled();
  expect(writes()).toHaveLength(0);
});
