// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Bot, InstanceInfo } from "@/state/store";

const fixture = vi.hoisted(() => ({ dispatch: (() => {}) as (...args: unknown[]) => void, instances: [] as unknown[], advanced: true,
  refreshInstances: (() => Promise.resolve()) as (options?: { cached?: boolean; reportErrors?: boolean }) => Promise<void>, refreshModels: ((_id: string) => Promise.resolve()) as (id: string) => Promise<void | "superseded"> }));
const api = vi.hoisted(() => vi.fn());
vi.mock("@/state/api", () => ({ api, ApiError: Error }));
vi.mock("@/lib/interface-mode", () => ({ useAdvancedMode: () => fixture.advanced, setAdvancedMode: () => {} }));
vi.mock("@/lib/use-owner-or-admin", () => ({ useOwnerOrAdmin: () => true }));
// The store's refresh callbacks keep one identity across renders, as the real store's do.
const refresh = { instances: (options?: Parameters<typeof fixture.refreshInstances>[0]) => fixture.refreshInstances(options), models: (id: string) => fixture.refreshModels(id) };
vi.mock("@/state/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/state/store")>()),
  useStore: () => ({
    state: { instances: fixture.instances, bots: [], modelVariantSessions: {}, config: { openai: { configured: true, last4: "1234" } } },
    dispatch: fixture.dispatch,
    refreshInstances: refresh.instances,
    refreshModels: refresh.models,
  }),
}));

const { ModelPicker } = await import("./ModelPicker");
const { resetAiSwitch, requestAiSwitch } = await import("@/lib/ai-switch");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const available = { state: "available", version: "1.0.0", authenticated: true } as const;
const opencode = {
  instanceId: "opencodeGo", driverKind: "opencodeGo", displayName: "OpenCode", access: "subscription", snapshot: available,
  models: { default: "free", options: [{ id: "free", label: "Free model" }] },
} as unknown as InstanceInfo;
const codex = {
  instanceId: "codex", driverKind: "codex", displayName: "Codex", access: "subscription", snapshot: available,
  models: { default: "gpt-5.6", options: [{ id: "gpt-5.6", label: "GPT-5.6" }] },
} as unknown as InstanceInfo;
const busyBot = {
  id: "maus", threadId: "thread-1", name: "Maus", title: "", description: "", notifications: true, color: "green", unread: false,
  busy: true, modelSelection: { instanceId: "opencodeGo", model: "free" }, messages: [],
} as unknown as Bot;

let host: HTMLDivElement;
let root: Root;
const trigger = () => host.querySelector<HTMLButtonElement>('[data-tour="model"]')!;
const buttonNamed = (name: string) => Array.from(document.querySelectorAll<HTMLButtonElement>("button"))
  .find((button) => button.getAttribute("aria-label") === name || button.textContent?.includes(name));

beforeEach(() => {
  fixture.advanced = true;
  api.mockReset();
  api.mockResolvedValue({ ok: true });
  fixture.dispatch = vi.fn();
  fixture.instances = [opencode, codex];
  fixture.refreshInstances = () => Promise.resolve();
  fixture.refreshModels = () => Promise.resolve();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(createElement(ModelPicker, { bot: busyBot, threadId: "thread-1" })));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  resetAiSwitch();
});

describe("the header model chip and Switch AI", () => {
  it("stays shut while the bot works, until Switch AI asks for it", () => {
    expect(trigger().disabled).toBe(true);
    act(() => requestAiSwitch({ botId: "maus", threadId: "thread-1", turnId: "turn-1", place: "header" }));
    expect(trigger().disabled).toBe(false);
    expect(document.querySelector("[data-model-picker-content]")).not.toBeNull();
  });

  it("stops that turn, not the store's model, when another AI is picked", () => {
    act(() => requestAiSwitch({ botId: "maus", threadId: "thread-1", turnId: "turn-1", place: "header" }));
    // Codex sits on the rail as its sign-in family, OpenAI.
    act(() => buttonNamed("OpenAI")!.click());
    act(() => buttonNamed("GPT-5.6")!.click());
    expect(api).not.toHaveBeenCalledWith("/api/bots/maus/interrupt", expect.anything());
    act(() => buttonNamed("Switch connection")!.click());
    expect(api).toHaveBeenCalledWith("/api/bots/maus/interrupt", { method: "POST", body: JSON.stringify({ threadId: "thread-1", turnId: "turn-1" }) });
    expect(vi.mocked(fixture.dispatch).mock.calls.filter(([action]) => (action as { type: string }).type === "setModel")).toEqual([]);
  });

  it("opens the bot panel's picker for Switch AI in Simple mode, where the panel's own Thinking row is the only effort control", () => {
    fixture.advanced = false;
    fixture.instances = [{ ...opencode, capabilities: { effortLevels: ["low", "high"] } }, codex];
    act(() => root.render(createElement(ModelPicker, { bot: busyBot, threadId: "thread-1", contained: true })));
    act(() => requestAiSwitch({ botId: "maus", threadId: "thread-1", turnId: "turn-1", place: "panel" }));
    expect(document.querySelector("[data-model-picker-content]")).not.toBeNull();
    expect(document.querySelector("[data-simple-effort]")).toBeNull();
  });

  it("shows no thinking-level buttons in the chat's menu while the turn runs: the server refuses them until it ends", () => {
    fixture.advanced = false;
    fixture.instances = [{ ...opencode, capabilities: { effortLevels: ["low", "high"] } }, codex];
    const show = (bot: Bot) => act(() => root.render(createElement(ModelPicker, { bot, threadId: "thread-1" })));
    show(busyBot);
    act(() => requestAiSwitch({ botId: "maus", threadId: "thread-1", turnId: "turn-1", place: "header" }));
    expect(document.querySelector("[data-model-picker-content]")).not.toBeNull();
    expect(document.querySelector("[data-simple-effort]")).toBeNull();
    show({ ...busyBot, busy: false });
    expect(document.querySelector("[data-simple-effort]")).not.toBeNull();
  });

  it("requires cross-provider consent under Full without resetting approvals or changing anything on Escape", () => {
    const bot = { ...busyBot, busy: false, approvalMode: "full" as const };
    fixture.instances = [opencode, { ...codex, snapshot: { ...available, account: { email: "work@example.test" }, billing: "subscription" } }];
    act(() => root.render(createElement(ModelPicker, { bot, threadId: "thread-1" })));
    const choose = () => {
      act(() => trigger().click());
      act(() => buttonNamed("OpenAI")!.click());
      act(() => buttonNamed("GPT-5.6")!.click());
    };
    choose();
    const dialog = document.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain("work@example.test");
    expect(dialog?.textContent).toContain("OpenCode · Free model");
    expect(dialog?.textContent).toContain("subscription");
    expect(dialog?.textContent).toContain("Only this conversation");
    expect(dialog?.textContent).not.toContain("reset");
    expect(document.activeElement?.textContent).toBe("Cancel");
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    expect(fixture.dispatch).not.toHaveBeenCalled();
    choose();
    act(() => buttonNamed("Switch connection")!.click());
    expect(fixture.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "setModel", botId: "maus", threadId: "thread-1", updateBotDefault: false,
      selection: { instanceId: "codex", model: "gpt-5.6" },
    });
  });

  it("rejects an approval if the target account changed while the dialog was open", () => {
    const bot = { ...busyBot, busy: false };
    const show = (email: string) => {
      fixture.instances = [opencode, { ...codex, snapshot: { ...available, account: { email } } }];
      act(() => root.render(createElement(ModelPicker, { bot, threadId: "thread-1" })));
    };
    show("personal@example.test");
    act(() => trigger().click());
    act(() => buttonNamed("OpenAI")!.click());
    act(() => buttonNamed("GPT-5.6")!.click());
    show("work@example.test");
    expect(buttonNamed("Switch connection")?.disabled).toBe(true);
    act(() => buttonNamed("Switch connection")!.click());
    expect(fixture.dispatch).not.toHaveBeenCalled();
  });

  it("asks before a thread-only switch when the thread, not the bot, is on Custom permissions", () => {
    const bot = { ...busyBot, busy: false, approvalMode: "ask",
      tasks: [{ threadId: "thread-1", approvalMode: "custom", modelSelection: busyBot.modelSelection }] } as unknown as Bot;
    act(() => root.render(createElement(ModelPicker, { bot, threadId: "thread-1" })));
    act(() => trigger().click());
    act(() => buttonNamed("OpenAI")!.click());
    act(() => buttonNamed("GPT-5.6")!.click());
    expect(document.body.textContent).toContain("Switch model with Ask permissions?");
    expect(document.querySelector("[data-switch-from]")?.textContent).toContain("OpenCode · Free model");
    expect(document.body.textContent).toContain("Codex · GPT-5.6");
    const setModels = () => vi.mocked(fixture.dispatch).mock.calls.filter(([action]) => (action as { type: string }).type === "setModel");
    act(() => buttonNamed("Cancel")!.click());
    expect(document.querySelector("[data-switch-from]")).toBeNull();
    expect(setModels()).toEqual([]);
    act(() => trigger().click());
    act(() => buttonNamed("OpenAI")!.click());
    act(() => buttonNamed("GPT-5.6")!.click());
    act(() => buttonNamed("Switch with Ask")!.click());
    expect(setModels()).toEqual([[expect.objectContaining({ threadId: "thread-1", resetApprovalToAsk: true,
      selection: expect.objectContaining({ instanceId: "codex", model: "gpt-5.6" }) })]]);
  });

  it.each([true, false])("keeps a rejected compatible server repairable without offering its custom models (advanced=%s)", async (advanced) => {
    fixture.advanced = advanced;
    fixture.refreshModels = vi.fn(async () => {});
    const refused = {
      instanceId: "openaiCompat", driverKind: "openai-compat", displayName: "CPU A", access: "api",
      snapshot: { state: "available", authenticated: false },
      models: { default: "saved", options: [{ id: "saved", label: "Saved", custom: true }, { id: "old", label: "Stale option", custom: true }] },
    };
    fixture.instances = [refused, codex];
    const bot = { ...busyBot, busy: false, modelSelection: { instanceId: "openaiCompat", model: "saved" } };
    act(() => root.render(createElement(ModelPicker, { bot, threadId: "thread-1" })));
    await act(async () => trigger().click());
    const menu = () => document.querySelector("[data-model-picker-content]")!;
    expect(fixture.refreshModels).not.toHaveBeenCalled();
    expect(menu().textContent).not.toContain("Stale option");
    if (!advanced) await act(async () => document.querySelector<HTMLButtonElement>("[data-simple-set-up]")!.click());
    expect(menu().querySelector("[data-engine-setup-api-key]")).not.toBeNull();
    expect(menu().textContent).toContain("The provider rejected the saved key");
    expect(menu().textContent).not.toMatch(/Ready|Stale option|Last successful refresh|agent is installed/);
    await act(async () => menu().querySelector<HTMLButtonElement>("[data-engine-setup-api-key] button")!.click());
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "toggleAppSettings", open: true, section: "connections" });
  });

  it("replaces the saved-key summary with repair, and never records a refusal as a successful refresh", async () => {
    const server = {
      instanceId: "openai", driverKind: "openai-compat", displayName: "OpenAI", access: "api",
      snapshot: { state: "available", authenticated: true }, models: { default: "m", options: [{ id: "m", label: "Model" }] },
    };
    const bot = { ...busyBot, busy: false, modelSelection: { instanceId: "openai", model: "m" } };
    const render = (authenticated: boolean) => {
      fixture.instances = [{ ...server, snapshot: { ...server.snapshot, authenticated } }];
      root.render(createElement(ModelPicker, { bot, threadId: "thread-1" }));
    };
    const refreshButton = () => document.querySelector<HTMLButtonElement>("[data-model-refresh]")!;
    act(() => render(true));
    await act(async () => trigger().click());
    expect(document.querySelector("[data-key-summary]")).not.toBeNull();
    fixture.refreshModels = async () => {
      render(false);
      throw Object.assign(new Error("refused"), { status: 502, body: { code: "key_rejected" } });
    };
    await act(async () => refreshButton().click());
    expect(document.querySelector("[data-key-summary]")).toBeNull();
    expect(document.querySelector("[data-key-replace]")).not.toBeNull();
    expect(document.querySelector("[data-model-refresh-error]")).toBeNull();
    act(() => render(true));
    expect(document.querySelector("[data-key-summary]")).not.toBeNull();
    expect(document.querySelector("[data-key-replace]")).toBeNull();
    fixture.refreshModels = async () => { throw new Error("timed out"); };
    await act(async () => refreshButton().click());
    const text = document.querySelector("[data-model-refresh-error]")?.textContent;
    expect(text).toContain("timed out");
    expect(text).not.toContain("Last successful refresh");
  });

  it("keeps a refused server in the picker even without an initial catalog", async () => {
    fixture.instances = [opencode, {
      instanceId: "openai-compat-test", driverKind: "openai-compat", displayName: "CPU B", access: "api",
      snapshot: { state: "available", authenticated: false }, models: { default: "", options: [] },
    }];
    act(() => root.render(createElement(ModelPicker, { bot: { ...busyBot, busy: false }, threadId: "thread-1" })));
    await act(async () => trigger().click());
    await act(async () => buttonNamed("CPU B")!.click());
    expect(document.querySelector("[data-engine-setup-api-key]")?.textContent).toContain("The provider rejected the saved key");
  });

  it("keeps the switch dialog open and says why when the bot starts working before confirmation", () => {
    const bot = { ...busyBot, busy: false, approvalMode: "ask",
      tasks: [{ threadId: "thread-1", approvalMode: "custom", modelSelection: busyBot.modelSelection }] } as unknown as Bot;
    act(() => root.render(createElement(ModelPicker, { bot, threadId: "thread-1" })));
    act(() => trigger().click());
    act(() => buttonNamed("OpenAI")!.click());
    act(() => buttonNamed("GPT-5.6")!.click());
    const setModels = () => vi.mocked(fixture.dispatch).mock.calls.filter(([action]) => (action as { type: string }).type === "setModel");
    act(() => root.render(createElement(ModelPicker, { bot: { ...bot, busy: true }, threadId: "thread-1" })));
    act(() => buttonNamed("Switch with Ask")!.click());
    expect(document.querySelector("[data-switch-busy]")?.textContent).toContain("bot is busy");
    expect(buttonNamed("Switch with Ask")?.disabled).toBe(true);
    expect(document.querySelector("[data-switch-from]")).not.toBeNull();
    expect(setModels()).toEqual([]);
    act(() => root.render(createElement(ModelPicker, { bot, threadId: "thread-1" })));
    expect(document.querySelector("[data-switch-busy]")).toBeNull();
    expect(buttonNamed("Switch with Ask")?.disabled).toBe(false);
    expect(setModels()).toEqual([]);
  });

  it("keeps a late refresh failure on its original connection and clears it after retry", async () => {
    const bot = { ...busyBot, busy: false };
    act(() => root.render(createElement(ModelPicker, { bot, threadId: "thread-1" })));
    await act(async () => trigger().click());
    const refreshButton = () => document.querySelector<HTMLButtonElement>("[data-model-refresh]")!;
    const failure = () => document.querySelector("[data-model-refresh-error]");
    let fail!: (error: Error) => void;
    fixture.refreshModels = vi.fn(() => new Promise<void>((_, reject) => { fail = reject; }));
    await act(async () => refreshButton().click());
    expect(fixture.refreshModels).toHaveBeenCalledWith("opencodeGo");
    act(() => buttonNamed("OpenAI")!.click());
    await act(async () => fail(new Error("connection unavailable")));
    expect(failure()).toBeNull();
    act(() => buttonNamed("OpenCode")!.click());
    expect(failure()?.textContent).toContain("connection unavailable");
    fixture.refreshModels = vi.fn(async () => {});
    await act(async () => refreshButton().click());
    expect(fixture.refreshModels).toHaveBeenCalledExactlyOnceWith("opencodeGo");
    expect(failure()).toBeNull();
  });

  it("remembers when this connection last refreshed and says so when a later refresh fails", async () => {
    const bot = { ...busyBot, busy: false };
    act(() => root.render(createElement(ModelPicker, { bot, threadId: "thread-1" })));
    await act(async () => trigger().click());
    const refreshButton = () => document.querySelector<HTMLButtonElement>("[data-model-refresh]")!;
    const failure = () => document.querySelector("[data-model-refresh-error]");
    // A refresh that succeeded has a time to mention; a failed one names it.
    await act(async () => refreshButton().click());
    expect(failure()).toBeNull();
    fixture.refreshModels = vi.fn(() => Promise.reject(new Error("timed out")));
    await act(async () => refreshButton().click());
    expect(failure()?.textContent).toContain("Last successful refresh:");
    expect(failure()?.textContent).toContain("timed out");
    // A connection with no earlier success just reports this failure.
    fixture.refreshModels = vi.fn(() => Promise.reject(new Error("unreachable")));
    act(() => buttonNamed("OpenAI")!.click());
    await act(async () => refreshButton().click());
    expect(failure()?.textContent).toContain("Could not refresh the model list: unreachable");
    expect(failure()?.textContent).not.toContain("Last successful refresh:");
  });

  it("does not record a superseded request as the last successful update", async () => {
    const bot = { ...busyBot, busy: false };
    act(() => root.render(createElement(ModelPicker, { bot, threadId: "thread-1" })));
    await act(async () => trigger().click());
    const refresh = () => document.querySelector<HTMLButtonElement>("[data-model-refresh]")!.click();
    fixture.refreshModels = async () => "superseded" as const;
    await act(async () => refresh());
    fixture.refreshModels = async () => { throw new Error("timed out"); };
    await act(async () => refresh());
    const error = document.querySelector("[data-model-refresh-error]")?.textContent;
    expect(error).toContain("timed out");
    expect(error).not.toContain("Last successful refresh:");
  });

  it("says when the model in effect is no longer in the connection's latest list", async () => {
    const retired = { ...busyBot, busy: false, modelSelection: { instanceId: "opencodeGo", model: "retired-model" } } as unknown as Bot;
    act(() => root.render(createElement(ModelPicker, { bot: retired, threadId: "thread-1" })));
    await act(async () => trigger().click());
    const notice = () => document.querySelector("[data-model-unlisted]")?.textContent;
    expect(notice()).toContain("retired-model");
    expect(notice()).toContain("OpenCode");
    act(() => trigger().click());
    act(() => root.render(createElement(ModelPicker, { bot: { ...busyBot, busy: false }, threadId: "thread-1" })));
    await act(async () => trigger().click());
    expect(notice()).toBeUndefined();
  });

  it("says why opening the list could not read the local engines, and clears it once a refresh works", async () => {
    fixture.refreshInstances = () => Promise.reject(new Error("sidecar offline"));
    act(() => root.render(createElement(ModelPicker, { bot: { ...busyBot, busy: false }, threadId: "thread-1" })));
    await act(async () => trigger().click());
    expect(document.querySelector("[data-model-refresh-error]")?.textContent).toContain("sidecar offline");
    fixture.refreshInstances = () => Promise.resolve();
    await act(async () => document.querySelector<HTMLButtonElement>("[data-model-refresh]")!.click());
    expect(document.querySelector("[data-model-refresh-error]")).toBeNull();
  });

  it.each([true, false])("retries a failed local read without invoking a provider (advanced=%s)", async advanced => {
    fixture.advanced = advanced;
    const read = vi.fn(async (options?: { reportErrors?: boolean }) => {
      if (options?.reportErrors && read.mock.calls.length === 1) throw new Error("Local list unavailable");
    });
    fixture.refreshInstances = read;
    fixture.refreshModels = vi.fn(async () => {});
    act(() => root.render(createElement(ModelPicker, { bot: { ...busyBot, busy: false }, threadId: "thread-1" })));
    await act(async () => trigger().click());
    expect(read).toHaveBeenCalledWith({ cached: true, reportErrors: true });
    const notice = document.querySelector("[data-model-refresh-error]")?.textContent;
    expect(notice).toContain("Could not read local engines (Local list unavailable)");
    expect(notice?.match(/try again/gi)).toHaveLength(1);
    await act(async () => document.querySelector<HTMLButtonElement>("[data-model-retry-local]")!.click());
    expect(read).toHaveBeenCalledTimes(2);
    expect(document.querySelector("[data-model-refresh-error]")).toBeNull();
    expect(fixture.refreshModels).not.toHaveBeenCalled();
  });

  it.each([true, false])("warns for missing compatible models only on a confirmed catalog (advanced=%s)", async advanced => {
    fixture.advanced = advanced;
    const server = { instanceId: "openai-compat-test", driverKind: "openai-compat", displayName: "Lab API",
      access: "api", snapshot: available, models: { default: "current", options: [{ id: "current", label: "Current", custom: true }] } };
    const bot = { ...busyBot, busy: false, modelSelection: { instanceId: server.instanceId, model: "retired" } };
    const render = (extra: object) => {
      fixture.instances = [{ ...server, ...extra }];
      act(() => root.render(createElement(ModelPicker, { bot, threadId: "thread-1" })));
    };
    render({});
    await act(async () => trigger().click());
    expect(document.querySelector("[data-model-unlisted]")?.textContent).toContain("retired");
    render({ modelsUnconfirmed: true });
    expect(document.querySelector("[data-model-unlisted]")).toBeNull();
    render({ snapshot: { ...available, authenticated: false } });
    expect(document.querySelector("[data-model-unlisted]")).toBeNull();
    expect(fixture.dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: "setModel" }));
  });

  it("ignores an intent for another place", () => {
    act(() => requestAiSwitch({ botId: "maus", threadId: "thread-1", turnId: "turn-1", place: "panel" }));
    expect(trigger().disabled).toBe(true);
  });
});

describe("a picker that opens before its engine has listed its models", () => {
  // Engines read their model lists lazily, so a fresh start can hand the picker an engine with none listed yet.
  const sonnet = { id: "claude-sonnet-5", label: "Claude Sonnet 5" };
  const claude = (options: Array<{ id: string; label: string; custom?: boolean }>) => ({
    instanceId: "claude", driverKind: "claudeAgent", displayName: "Claude", access: "subscription",
    snapshot: { state: "available", version: "2.1.300", authenticated: true }, models: { default: "claude-sonnet-5", options },
  }) as unknown as InstanceInfo;
  const onClaude = { ...busyBot, modelSelection: { instanceId: "claude", model: "claude-sonnet-5" } } as Bot;
  const text = () => document.querySelector("[data-model-picker-content]")?.textContent ?? "";
  let arrive: () => void;
  const readList = (listed: Array<{ id: string; label: string; custom?: boolean }>) => {
    const read = new Promise<void>((resolve) => { arrive = () => { fixture.instances = [claude(listed), codex]; resolve(); }; });
    fixture.refreshInstances = vi.fn(() => read);
    fixture.refreshModels = vi.fn(() => read);
  };

  it.each([
    ["Switch AI", () => act(() => requestAiSwitch({ botId: "maus", threadId: "thread-1", turnId: "turn-1", place: "header" }))],
    ["the model chip", () => {
      act(() => root.render(createElement(ModelPicker, { bot: { ...onClaude, busy: false }, threadId: "thread-1" })));
      act(() => trigger().click());
    }],
  ])("opened by %s, says it is loading, then lands on the engine's own models when they arrive", async (_by, openPicker) => {
    fixture.instances = [claude([]), codex];
    readList([sonnet]);
    act(() => root.render(createElement(ModelPicker, { bot: onClaude, threadId: "thread-1" })));
    openPicker();
    expect(text()).toContain("Loading Claude models");
    expect(text()).not.toContain("No local models found");
    await act(async () => arrive());
    expect(text()).toContain("Claude Sonnet 5");
    expect(text()).not.toContain("Loading Claude models");
    expect(text()).not.toContain("No local models found");
    expect(text()).not.toContain("Back to Claude models");
  });

  it("offers local models once the read finds none of the engine's own", async () => {
    fixture.instances = [claude([]), codex];
    readList([]);
    act(() => root.render(createElement(ModelPicker, { bot: onClaude, threadId: "thread-1" })));
    act(() => requestAiSwitch({ botId: "maus", threadId: "thread-1", turnId: "turn-1", place: "header" }));
    await act(async () => arrive());
    expect(text()).toContain("No local models found");
    expect(text()).not.toContain("Loading Claude models");
  });

  it("opens Switch AI on the bot's own engine, not the one the picker was last left on", () => {
    fixture.instances = [claude([sonnet]), codex];
    act(() => root.render(createElement(ModelPicker, { bot: { ...onClaude, busy: false }, threadId: "thread-1" })));
    act(() => trigger().click());
    act(() => buttonNamed("OpenAI")!.click());
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    act(() => root.render(createElement(ModelPicker, { bot: onClaude, threadId: "thread-1" })));
    act(() => requestAiSwitch({ botId: "maus", threadId: "thread-1", turnId: "turn-1", place: "header" }));
    expect(text()).toContain("Claude Sonnet 5");
    expect(text()).not.toContain("GPT-5.6");
  });
});
