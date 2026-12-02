import { loadLocale } from "@/lib/i18n";
// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const fixture = vi.hoisted(() => ({ api: vi.fn(), dispatch: vi.fn() }));
vi.mock("@/state/store", () => ({ api: fixture.api, useStore: () => ({ state: { bots: [{ id: "chief", name: "主助手", chiefOfStaff: true }, { id: "coder", name: "开发助手" }] }, dispatch: fixture.dispatch }) }));
vi.mock("./Dialog", () => ({ Dialog: ({ children }: { children: import("react").ReactNode }) => children, field: "", primary: "" }));
import { ProjectDialog } from "./ProjectDialog";
let root: Root;
let host: HTMLDivElement;
beforeEach(async () => { await loadLocale("zh"); vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); fixture.api.mockReset(); fixture.dispatch.mockClear(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); });
async function fill(selector: string, value: string) { const input = host.querySelector<HTMLInputElement>(selector)!; await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value); input.dispatchEvent(new Event("input", { bubbles: true })); }); }
it("creates through the upstream group API with an explicit directory and lead", async () => {
  fixture.api.mockResolvedValue({ group: { id: "project", name: "网站" } });
  const close = vi.fn(); await act(async () => root.render(createElement(ProjectDialog, { onClose: close })));
  await fill('input[maxlength="100"]', "网站"); await fill('input[placeholder*="Projects"]', "D:\\Projects\\site");
  await act(async () => host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  const [path, options] = fixture.api.mock.calls[0]!;
  expect(path).toBe("/api/groups"); expect(JSON.parse(options.body)).toMatchObject({ name: "网站", memberIds: ["chief"], setup: { cwd: "D:\\Projects\\site", defaultResponder: { kind: "member", botId: "chief" } } });
  expect(fixture.dispatch).toHaveBeenCalledWith({ type: "select", id: "project" }); expect(close).toHaveBeenCalledOnce();
});
it("retains the draft and exposes a creation failure without starting work", async () => {
  fixture.api.mockRejectedValue(new Error("目录不可用")); const close = vi.fn();
  await act(async () => root.render(createElement(ProjectDialog, { onClose: close }))); await fill('input[maxlength="100"]', "保留草稿");
  await act(async () => host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  expect(host.querySelector('[role="alert"]')?.textContent).toBe("目录不可用"); expect(host.querySelector<HTMLInputElement>('input[maxlength="100"]')?.value).toBe("保留草稿"); expect(close).not.toHaveBeenCalled(); expect(fixture.dispatch).not.toHaveBeenCalled();
});
it("updates an open project form immediately without losing its draft", async () => {
  await act(async () => root.render(createElement(ProjectDialog, {onClose: vi.fn()})));
  await fill('input[maxlength="100"]', "保留输入");
  await act(async () => { await loadLocale("en"); });
  expect(host.textContent).toContain("Project name");
  expect(host.textContent).toContain("Create and start");
  expect(host.querySelector<HTMLInputElement>('input[maxlength="100"]')?.value).toBe("保留输入");
  await act(async () => { await loadLocale("zh-tw"); });
  expect(host.textContent).toContain("專案名稱");
  expect(host.textContent).toContain("建立並開始");
});

it("locks the submitted draft, ignores duplicate submits and unlocks after failure", async () => {
  let reject!: (error: Error) => void;
  fixture.api.mockReturnValue(new Promise((_, fail) => { reject = fail; }));
  await act(async () => root.render(createElement(ProjectDialog, { onClose: vi.fn() })));
  await fill('input[maxlength="100"]', "提交中的项目");
  const form = host.querySelector("form")!;
  await act(async () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  expect(form.getAttribute("aria-busy")).toBe("true");
  expect(host.querySelector("fieldset")?.disabled).toBe(true);
  expect(host.querySelector("fieldset select")).not.toBeNull();
  await act(async () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  expect(fixture.api).toHaveBeenCalledTimes(1);
  await act(async () => reject(new Error("请重试")));
  expect(host.querySelector("fieldset")?.disabled).toBe(false);
  expect(form.getAttribute("aria-busy")).toBe("false");
  expect(host.querySelector<HTMLInputElement>('input[maxlength="100"]')?.value).toBe("提交中的项目");
  expect(host.querySelector('[role="alert"]')?.textContent).toBe("请重试");
});
it("ignores an empty project submitted outside native browser validation", async () => {
  await act(async () => root.render(createElement(ProjectDialog, { onClose: vi.fn() })));
  await act(async () => host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  expect(fixture.api).not.toHaveBeenCalled();
});
