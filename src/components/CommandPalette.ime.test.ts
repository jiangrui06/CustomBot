// @vitest-environment happy-dom
import { act, createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, type Bot, type Group } from "@/state/store";

const fixture = vi.hoisted(() => ({ dispatch: vi.fn() }));
vi.mock("@/state/store", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/state/store")>();
  return {
    ...original,
    api: vi.fn(async () => ({ hits: [] })),
    useStore: () => ({ state: { ...original.initialState, bots: [bot], groups: [room] }, dispatch: fixture.dispatch }),
  };
});

import { CommandPalette, openCommandPalette } from "./CommandPalette";

const bot: Bot = {
  id: "ime-bot", threadId: "ime-thread", name: "Shelby", title: "", description: "",
  color: "blue", notifications: false, unread: false, busy: false, messages: [], section: "",
  modelSelection: { instanceId: "claude", model: "fake" },
};
const room = { id: "ime-room", name: "设计评审", memberIds: [bot.id] } as unknown as Group;

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
});

function open() {
  flushSync(() => root.render(createElement(CommandPalette)));
  flushSync(() => openCommandPalette());
  return document.querySelector<HTMLInputElement>('[role="dialog"] input')!;
}

function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  flushSync(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function press(input: HTMLInputElement, key: string, init: KeyboardEventInit = {}) {
  flushSync(() => input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init })));
}

const dialog = () => document.querySelector('[role="dialog"]');

describe("Command palette with an input method", () => {
  it.each([
    { name: "composition", init: { isComposing: true } },
    { name: "IME key code", init: { keyCode: 229 } },
  ])("does not open the top match on the Enter that belongs to the $name", ({ init }) => {
    const input = open();
    type(input, "she");
    press(input, "Enter", init);
    expect(fixture.dispatch).not.toHaveBeenCalled();
    expect(dialog()).not.toBeNull();
  });

  it("keeps the palette open when Escape only dismisses the candidate list", () => {
    const input = open();
    const onDocumentKey = vi.fn();
    document.addEventListener("keydown", onDocumentKey);
    type(input, "sheji");
    press(input, "Escape", { isComposing: true });
    document.removeEventListener("keydown", onDocumentKey);
    expect(dialog()).not.toBeNull();
    expect(onDocumentKey).not.toHaveBeenCalled();
  });

  it("opens the match on the Enter after the text is committed", () => {
    const input = open();
    type(input, "设计");
    press(input, "Enter");
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "select", id: room.id });
    expect(dialog()).toBeNull();
  });

  it("leaves Ctrl+K to the input method before opening the palette", () => {
    flushSync(() => root.render(createElement(CommandPalette)));
    flushSync(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, isComposing: true })));
    expect(dialog()).toBeNull();
  });
});

describe("Command palette message search", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const debounce = () => act(async () => { await vi.advanceTimersByTimeAsync(160); });
  const retry = () => host.querySelector<HTMLButtonElement>('[data-palette-search="error"] button');

  it("keeps instant matches when messages fail, then retries the same query without losing focus", async () => {
    vi.mocked(api).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ hits: [] });
    const input = open();
    type(input, "Shelby");
    expect(host.querySelector('[data-palette-search="loading"]')).not.toBeNull();
    await debounce();
    expect(host.textContent).toContain("Shelby");
    expect(retry()).not.toBeNull();
    flushSync(() => retry()!.click());
    expect(document.activeElement).toBe(input);
    await debounce();
    expect(retry()).toBeNull();
    expect(host.querySelector("[data-palette-search]")).toBeNull();
    expect(vi.mocked(api).mock.calls.map(call => call[0])).toEqual(Array(2).fill("/api/search?q=shelby&limit=12"));
    expect(fixture.dispatch).not.toHaveBeenCalled();
  });

  it("only announces an empty result after a successful search and ignores a superseded failure", async () => {
    const old = Promise.withResolvers<never>();
    vi.mocked(api).mockReturnValueOnce(old.promise);
    const input = open();
    type(input, "old-query");
    await debounce();
    type(input, "new-query");
    expect(host.textContent).not.toContain("new-query");
    await debounce();
    await act(async () => { old.reject(new Error("old request failed")); });
    expect(retry()).toBeNull();
    expect(host.querySelector('[role="status"]')?.textContent).toContain("new-query");
  });

  it("uses the focused row after tabbing instead of the previous keyboard selection", () => {
    open();
    const row = [...host.querySelectorAll("button")].find(button => button.textContent?.includes(room.name))!;
    flushSync(() => row.focus());
    expect(row.classList.contains("bg-menu-active")).toBe(true);
    const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    flushSync(() => { if (row.dispatchEvent(enter)) row.click(); });
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "select", id: room.id });
    expect(fixture.dispatch).toHaveBeenCalledTimes(1);
  });
});
