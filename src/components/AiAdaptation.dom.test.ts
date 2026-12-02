// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setLocale } from "@/lib/i18n";
const f = vi.hoisted(() => ({ api: vi.fn(), refresh: vi.fn(), dispatch: vi.fn() }));
vi.mock("@/state/store", () => ({ api: f.api }));
vi.mock("@/state/store-select", () => ({ useStoreActions: () => ({ refreshInstances: f.refresh, dispatch: f.dispatch }) }));
import { AiAdaptation } from "./AiAdaptation";
let container: HTMLDivElement, root: Root;
beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); setLocale("en"); f.api.mockReset(); f.dispatch.mockReset();
  f.api.mockImplementation(async (_path, init) => init?.method === "POST" ? { bot: { id: "bot-one", name: "Fixture" } } : { candidates: [{ id: "one", name: "Fixture", location: "C:/agent.exe", driver: "codex", selectable: true }, { id: "empty", name: "Ollama", location: "localhost", driver: "openai-compat", selectable: false, reason: "no-models" }], drivers: [{ id: "codex", name: "Codex" }] });
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  await act(async () => root.render(createElement(AiAdaptation)));
});
afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals(); });
const click = async (text: string) => { const b = [...container.querySelectorAll("button")].find(b => b.textContent?.includes(text)); expect(b).toBeTruthy(); await act(async () => b!.click()); };
it("scans only on demand, permits selection and creates only the selected bot", async () => {
  expect(f.api).not.toHaveBeenCalled(); await click("Auto-adapt");
  const boxes = container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'); expect(boxes[1].disabled).toBe(true);
  await act(async () => boxes[0].click()); await click("Verify and create selected");
  const post = f.api.mock.calls.find(([, init]) => init?.method === "POST"); expect(JSON.parse(post![1].body)).toEqual({ candidateId: "one", name: "Fixture" });
  expect(container.textContent).toContain("Verified and created: Fixture"); expect(f.dispatch).toHaveBeenCalledTimes(1);
});
it("shows failure without dispatching a bot and keeps selection for retry", async () => {
  await click("Auto-adapt"); await act(async () => container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
  f.api.mockRejectedValueOnce(Error("Authentication required")); await click("Verify and create selected");
  expect(container.textContent).toContain("Authentication required"); expect(f.dispatch).not.toHaveBeenCalled(); expect(container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked).toBe(true);
});
it("opens manual addition without requiring a detected tool", async () => {
  await click("Add manually"); expect(container.querySelector("form")).toBeTruthy();
  expect(container.textContent).toContain("CLI path and arguments"); expect(container.querySelector('option[value="openai-compat"]')).toBeTruthy(); expect(f.api.mock.calls.every(([path]) => path.includes("drivers=1"))).toBe(true);
});
it("explains the official runtime installation before the user connects", async () => {
  f.api.mockResolvedValueOnce({ candidates: [{ id: "kimi", name: "Kimi Code", driver: "kimiAgent", location: "E:/Kimi Code/Kimi Code.exe", selectable: true, installsRuntime: true }], drivers: [] });
  await click("Auto-adapt");
  expect(container.textContent).toContain("official Kimi CLI");
  expect(f.api.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
});

it("lists missing providers with an existing settings entry and supports filtering", async () => {
  const configure = vi.fn();
  await act(async () => root.render(createElement(AiAdaptation, { onConfigure: configure })));
  f.api.mockResolvedValueOnce({ candidates: [{ id: "groq", name: "Groq", driver: "groq", source: "provider", location: "", selectable: false, reason: "needs-setup", setupInstanceId: "groq" }], drivers: [] });
  await click("Auto-adapt");
  expect(container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.disabled).toBe(true);
  expect(container.textContent).toContain("account, key or endpoint");
  await click("Open provider settings"); expect(configure).toHaveBeenCalledWith("groq");
});

it("scans the selected installation directory and leaves results alone when the picker is cancelled", async () => {
  const folder = "E:\\Agent Tools";
  const pickFolder = vi.fn().mockResolvedValueOnce(folder).mockResolvedValueOnce(null);
  const original = window.ogb;
  try {
    window.ogb = { pickFolder } as unknown as typeof window.ogb;
    await act(async () => root.render(createElement(AiAdaptation)));
    await click("Choose install folder");
    expect(f.api.mock.calls[0][0]).toBe("/api/ai-adaptation?folder=" + encodeURIComponent(folder));
    await click("Choose install folder");
    expect(f.api).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain(folder);
  } finally { window.ogb = original; }
});
