// @vitest-environment happy-dom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setLocale } from "@/lib/i18n";
const f = vi.hoisted(() => ({ desktop: vi.fn() }));
vi.mock("./AiAdaptation", () => ({ AiAdaptation: () => {
  const [draft, setDraft] = useState("");
  return createElement("input", { "aria-label": "draft", value: draft, onInput: (e: { currentTarget: HTMLInputElement }) => setDraft(e.currentTarget.value) });
} }));
vi.mock("./LocalAiApps", () => ({ LocalAiApps: () => { f.desktop(); return createElement("p", null, "desktop tools"); } }));
import { AiConnectionHub } from "./AiConnectionHub";
let container: HTMLDivElement, root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); setLocale("en"); f.desktop.mockClear();
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
});
afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals(); });
const render = async (readOnly = false) => act(async () => root.render(createElement(AiConnectionHub, { readOnly, children: createElement("p", null, "provider management") })));
const click = async (name: string) => act(async () => [...container.querySelectorAll("button")].find(b => b.textContent === name)!.click());
it("starts with provider management, without mounting or scanning desktop tools", async () => {
  await render();
  expect(container.querySelector<HTMLElement>("#ai-hub-connections")!.hidden).toBe(false);
  expect(container.querySelector("input")).toBeNull(); expect(f.desktop).not.toHaveBeenCalled();
  expect(container.textContent).toContain("remaining quota");
  await click("Desktop connections"); expect(f.desktop).toHaveBeenCalledTimes(1);
  expect(container.querySelector<HTMLElement>("#ai-hub-connections")!.hidden).toBe(true);
});
it("preserves a manual draft across view switches, keeping only the active view visible", async () => {
  await render(); await click("Add Bot");
  const input = container.querySelector("input")!;
  await act(async () => { input.value = "C:/my-agent.exe"; input.dispatchEvent(new Event("input", { bubbles: true })); });
  await click("Connections"); expect(container.querySelector<HTMLElement>("#ai-hub-add")!.hidden).toBe(true);
  await click("Add Bot"); expect(container.querySelector("input")).toBe(input); expect(input.value).toBe("C:/my-agent.exe");
  expect(container.querySelectorAll('[aria-pressed="true"]')).toHaveLength(1);
});
it("does not expose mutation views in a hosted read-only workspace", async () => {
  await render(true); expect(container.querySelectorAll("button")).toHaveLength(1);
  expect(container.querySelector("#ai-hub-add")).toBeNull(); expect(f.desktop).not.toHaveBeenCalled();
});
