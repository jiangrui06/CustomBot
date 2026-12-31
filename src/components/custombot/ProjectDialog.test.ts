import { appendComposerDraft, failedComposerSends, getDraft, getDraftChannelMode, restoredSendId } from "@/lib/drafts";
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
async function fill(selector: string, value: string) {
  const input = host.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
  await act(async () => {
    const prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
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
  await fill('[name="goal"]', "仅本次");
  await fill('[name="bulletin"]', "持久约定");
  await act(async () => { await loadLocale("en"); });
  expect(host.textContent).toContain("Project name");
  expect(host.textContent).toContain("Create and start");
  expect(host.querySelector<HTMLInputElement>('input[maxlength="100"]')?.value).toBe("保留输入");
  await act(async () => { await loadLocale("zh-tw"); });
  expect(host.textContent).toContain("專案名稱");
  expect(host.textContent).toContain("建立並開始");
  expect(host.textContent).toContain("專案公告");
  expect(host.querySelector<HTMLTextAreaElement>('[name="goal"]')?.value).toBe("仅本次");
  expect(host.querySelector<HTMLTextAreaElement>('[name="bulletin"]')?.value).toBe("持久约定");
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

async function openProject(name = "应用开发") {
  const close = vi.fn();
  fixture.api.mockResolvedValue({ group: { id: "project", threadId: name } });
  await act(async () => root.render(createElement(ProjectDialog, { onClose: close })));
  await fill('input[maxlength="100"]', name);
  return close;
}
async function submit(start = false) {
  await act(async () => host.querySelector<HTMLButtonElement>(start ? 'footer button[type="button"]' : 'footer button[type="submit"]')!.click());
}

it("filters members without losing a selection or accidentally submitting the project", async () => {
  await openProject("搜索");
  const filter = ".project-member-filter input";
  const input = host.querySelector<HTMLInputElement>(filter)!;
  const count = () => host.querySelector(".project-member-count")?.textContent;
  expect(count()).toBe("1 / 2");
  expect(host.querySelector(".project-members small")?.textContent).toBe("负责人");
  await fill(filter, " 开发 ");
  expect(host.querySelectorAll(".project-members label")).toHaveLength(1);
  await act(async () => host.querySelector<HTMLInputElement>(".project-members input")!.click());
  expect(count()).toBe("2 / 2");
  await fill(filter, "没人");
  expect(host.querySelector('[role="status"]')?.textContent).toContain("没有匹配");
  const enter = new KeyboardEvent("keydown", { key:"Enter", bubbles:true, cancelable:true });
  await act(async () => input.dispatchEvent(enter));
  expect(enter.defaultPrevented).toBe(true);
  expect(fixture.api).not.toHaveBeenCalled();
  await act(async () => input.dispatchEvent(new KeyboardEvent("keydown", { key:"Escape", bubbles:true, cancelable:true })));
  expect(input.value).toBe("");
  expect(document.activeElement).toBe(input);
  expect(host.querySelectorAll(".project-members input:checked")).toHaveLength(2);
  await submit();
  expect(JSON.parse(fixture.api.mock.calls[0]![1].body).memberIds).toEqual(["chief", "coder"]);
});

it("opens the local folder picker with the existing path and preserves it on cancel", async () => {
  const pickFolder = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce("D:\\第二个项目");
  vi.stubGlobal("ogb", { pickFolder });
  await openProject("本机路径");
  const selector = 'input[placeholder*="Projects"]';
  await fill(selector, "D:\\Projects\\site");
  const browse = () => act(async () => host.querySelector<HTMLButtonElement>("[data-project-pick-folder]")!.click());
  await browse();
  expect(pickFolder).toHaveBeenCalledWith("D:\\Projects\\site");
  expect(host.querySelector<HTMLInputElement>(selector)?.value).toBe("D:\\Projects\\site");
  await browse();
  expect(fixture.api).not.toHaveBeenCalled();
  await submit();
  expect(JSON.parse(fixture.api.mock.calls[0]![1].body).setup.cwd).toBe("D:\\第二个项目");
});

it("never offers the local directory picker for a remote project", async () => {
  vi.stubGlobal("ogb", { pickFolder: vi.fn(), remoteClient: { active: true } });
  await openProject("远程路径");
  expect(host.querySelector("[data-project-pick-folder]")).toBeNull();
  await fill('input[placeholder*="Projects"]', "/srv/project");
  await submit();
  expect(JSON.parse(fixture.api.mock.calls[0]![1].body).setup.cwd).toBe("/srv/project");
});

function createdBulletin() {
  expect(fixture.api).toHaveBeenCalledOnce();
  return JSON.parse(fixture.api.mock.calls[0]![1].body).setup.bulletin;
}

it("reuses one project operation across a lost response and starts only the recovered thread", async () => {
  const close = await openProject("replay");
  await fill('[name="goal"]', "只启动一次");
  fixture.api.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  await submit(true);
  expect(close).not.toHaveBeenCalled();
  expect(fixture.dispatch).not.toHaveBeenCalled();
  await submit(true);
  const keys = fixture.api.mock.calls.map(([, init]) => new Headers(init.headers).get("Idempotency-Key"));
  expect(keys[0]).toMatch(/^[\w-]{20,128}$/);
  expect(keys).toEqual([keys[0], keys[0]]);
  expect(fixture.dispatch.mock.calls.map(([action]) => action).filter(action => action.type === "sendGroup"))
    .toEqual([expect.objectContaining({ groupId: "project", threadId: "replay", text: "只启动一次" })]);
  expect(close).toHaveBeenCalledOnce();
  await act(async () => root.render(null));
  await openProject("replay");
  await submit();
  expect(new Headers(fixture.api.mock.calls[2]![1].headers).get("Idempotency-Key")).not.toBe(keys[0]);
});

it("never writes a one-off goal into shared instructions, including projects with no bulletin", async () => {
  appendComposerDraft("group:old:other", "尚未发送的任务");
  const close = await openProject();
  await fill("textarea", "  本次任务 A  ");
  await submit(true);
  expect(createdBulletin()).toBe("");
  expect(getDraft(localStorage, "group:old:other")).toBe("尚未发送的任务");
  expect(getDraft(localStorage, "group:project:应用开发")).toBe("");
  expect(fixture.dispatch).toHaveBeenCalledWith(expect.objectContaining({
    type: "sendGroup", groupId: "project", threadId: "应用开发", text: "本次任务 A", mode: "goal",
  }));
  expect(close).toHaveBeenCalledOnce();
});

it("sends only the goal once and recovers a failed first send for its own thread and send ID", async () => {
  await openProject("send");
  await fill('[name="goal"]', "  绘图  ");
  await fill('[name="bulletin"]', "  长期约定\n保留原文  ");
  await submit(true);
  expect(createdBulletin()).toBe("  长期约定\n保留原文  ");
  const sends = fixture.dispatch.mock.calls.map(([action]) => action).filter(action => action.type === "sendGroup");
  expect(sends).toHaveLength(1);
  expect(sends[0]).toMatchObject({ threadId: "send", text: "绘图", mode: "goal", sendId: expect.any(String) });
  const key = "group:project:send";
  expect(getDraft(localStorage, key)).toBe("");
  sends[0].onError();
  expect(getDraft(localStorage, key)).toBe("绘图");
  expect(getDraftChannelMode(localStorage, key)).toBe("goal");
  expect(restoredSendId(key)).toBe(sends[0].sendId);
});

it("leaves a first goal as an unsent draft on Create without making it a bulletin", async () => {
  await openProject("later");
  await fill('[name="goal"]', "  任务 A ");
  await fill('[name="bulletin"]', "遵守长期约定");
  await submit();
  expect(createdBulletin()).toBe("遵守长期约定");
  expect(fixture.dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: "sendGroup" }));
  expect(getDraft(localStorage, "group:project:later")).toBe("任务 A");
  expect(getDraftChannelMode(localStorage, "group:project:later")).toBe("goal");
  expect(getDraft(localStorage, "group:project:other")).toBe("");
});

it("can create a project with only shared instructions and cannot start those instructions as a goal", async () => {
  await openProject("only");
  await fill('[name="bulletin"]', "沟通时附上分支名");
  await fill('[name="goal"]', "  ");
  expect(host.querySelector<HTMLButtonElement>('footer button[type="button"]')!.disabled).toBe(true);
  await submit();
  expect(createdBulletin()).toBe("沟通时附上分支名");
  expect(getDraft(localStorage, "group:project:only")).toBe("");
  expect(fixture.dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: "sendGroup" }));
});

it("never overwrites newer composer edits if the first send fails late", async () => {
  await openProject("late");
  await fill('[name="goal"]', "任务 A");
  await submit(true);
  const key = "group:project:late";
  appendComposerDraft(key, "接下来手写的内容");
  fixture.dispatch.mock.calls.find(([action]) => action.type === "sendGroup")![0].onError();
  expect(getDraft(localStorage, key)).toBe("接下来手写的内容");
  expect(failedComposerSends(key)).toMatchObject([{ text: "任务 A", channelMode: "goal" }]);
});
