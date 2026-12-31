// @vitest-environment happy-dom
import { createElement as h, Fragment } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BotEditorStore, initialState, type Bot } from "@/state/store";
import { setSidebarDensity } from "@/lib/sidebar-preferences";
import { CommandPalette } from "./CommandPalette";
import { Sidebar } from "./Sidebar";

vi.mock("./DesktopCapabilities", async original => ({
  ...await original<typeof import("./DesktopCapabilities")>(),
  useDesktopCapabilities: () => ({ capabilities: { dictation: { available: false }, host: { packaged: true, platform: "other" }, localComputer: { available: false } }, ready: true }),
}));
vi.mock("@/lib/interface-mode", async original => ({
  ...await original<typeof import("@/lib/interface-mode")>(), useAdvancedMode: () => true,
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

let host: HTMLDivElement;
let root: Root;
const closeDrawer = vi.fn();
const layout = () => host.querySelector<HTMLElement>("[data-workspace-nav]")?.dataset.workspaceNav;
const palette = () => host.querySelector('[role="dialog"][data-look="dialog"]');
function press(key: string, init: KeyboardEventInit = {}, consumed = false) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  if (consumed) event.preventDefault();
  flushSync(() => (document.activeElement ?? document.body).dispatchEvent(event));
  return event;
}

beforeEach(() => {
  closeDrawer.mockClear();
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  setSidebarDensity("comfortable");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const bot: Bot = {
    id: "atlas", threadId: "task", name: "Atlas", title: "", description: "", color: "blue", unread: false,
    notifications: true, messages: [], modelSelection: { instanceId: "test", model: "test" },
  };
  const value = {
    state: { ...initialState, connected: true, selectedId: bot.id, bots: [bot] },
    dispatch: vi.fn(), flushBotPatches: async () => null, refreshInstances: async () => {}, refreshModels: async () => {},
  };
  flushSync(() => root.render(h(BotEditorStore, {
    value, children: h(Fragment, null, h(Sidebar, { open: true, onClose: closeDrawer }), h(CommandPalette)),
  })));
});

afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setSidebarDensity("comfortable");
});

it("keeps palette, sidebar and drawer shortcuts behind the active assistant library", () => {
  flushSync(() => host.querySelector<HTMLButtonElement>("[data-open-crew]")!.click());
  const dialog = document.querySelector<HTMLDialogElement>("dialog[open]")!;
  // happy-dom sets 'open' for show and showModal alike and has no top layer.
  const matches = dialog.matches.bind(dialog);
  vi.spyOn(dialog, "matches").mockImplementation(selector => selector === ":modal" || matches(selector));
  press("k", { ctrlKey: true });
  press("\\", { ctrlKey: true });
  expect(press("Escape").defaultPrevented).toBe(false); // let the native dialog cancel
  expect(closeDrawer).not.toHaveBeenCalled();
  expect(layout()).toBe("full");
  expect(palette()).toBeNull();
  flushSync(() => dialog.dispatchEvent(new Event("cancel", { cancelable: true })));
  expect(dialog.isConnected).toBe(false);
  press("Escape");
  expect(closeDrawer).toHaveBeenCalledTimes(1);
});

it("honours consumed keys and IME, with ordinary shortcuts still available under a modeless dialog", () => {
  press("Escape", { isComposing: true });
  press("Escape", {}, true);
  press("\\", { ctrlKey: true, isComposing: true });
  press("\\", { ctrlKey: true }, true);
  expect(closeDrawer).not.toHaveBeenCalled();
  expect(layout()).toBe("full");
  const dialog = document.createElement("dialog");
  document.body.append(dialog);
  try {
    dialog.show();
    press("\\", { ctrlKey: true });
    expect(layout()).toBe("rail");
    press("\\", { ctrlKey: true });
    expect(layout()).toBe("full");
    press("k", { ctrlKey: true });
    expect(palette()).not.toBeNull();
    press("k", { ctrlKey: true });
    expect(palette()).toBeNull();
  } finally {
    dialog.close();
    dialog.remove();
  }
});
