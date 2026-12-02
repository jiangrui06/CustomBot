// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { loadLocale } from "@/lib/i18n";
const fixture = vi.hoisted(() => ({ dispatch: vi.fn(), openBot: vi.fn(), state: { selectedId: "chief", bots: [{id:"chief", name:"总管", chiefOfStaff:true}, {id:"coder",name:"Coder"}, {id:"hidden",name:"Hidden",hidden:true}], groups: [{id:"project",name:"网站项目"},{id:"dm",name:"私聊",dm:true}] } }));
vi.mock("@/state/store", () => ({useStore: () => ({state:fixture.state,dispatch:fixture.dispatch}),openBot:fixture.openBot}));
vi.mock("../NewBotDialog", () => ({NewBotDialog: () => createElement("div", {"data-dialog":"assistant"})}));
vi.mock("./ProjectDialog", () => ({ProjectDialog: () => createElement("div", {"data-dialog":"project"})}));
vi.mock("./KnowledgeDialog", () => ({KnowledgeDialog: () => createElement("div", {"data-dialog":"knowledge"})}));
import { WorkspaceSidebar } from "./WorkspaceSidebar";
let root: Root, host: HTMLDivElement;
const close = vi.fn();
beforeEach(async () => { await loadLocale("zh"); vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true); vi.clearAllMocks(); host=document.createElement("div"); document.body.append(host); root=createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); });
const render = async (compact=false) => act(async () => root.render(createElement(WorkspaceSidebar, {open:true,onClose:close,collapseToIcons:compact})));
const button = (name:string) => [...host.querySelectorAll("button")].find(b => b.getAttribute("aria-label")===name || b.textContent===name)!;
it("keeps the chief pinned, excludes hidden bots and DMs, and opens existing assistants",async()=>{
 await render(); expect(host.textContent).not.toContain("Hidden"); expect(host.textContent).not.toContain("私聊"); expect(host.querySelector('[aria-current="page"]')?.textContent).toContain("主助手");
 await act(async()=>button("Coder").click()); expect(fixture.openBot).toHaveBeenCalledWith(fixture.dispatch,fixture.state.bots[1],false); expect(close).toHaveBeenCalledOnce();
});
it("trims search and matches names regardless of case without hiding the chief",async()=>{
 await render(); const input=host.querySelector("input")!;
 await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!.call(input,"  CODER  "); input.dispatchEvent(new Event("input",{bubbles:true}));});
 expect(button("Coder")).toBeTruthy(); expect(host.textContent).not.toContain("网站项目"); expect(host.textContent).toContain("没有匹配结果"); expect(host.querySelector('[aria-current="page"]')).not.toBeNull();
});
it("opens the canonical model settings and selects projects",async()=>{
 await render(); await act(async()=>button("模型与连接").click()); expect(fixture.dispatch).toHaveBeenCalledWith({type:"toggleAppSettings",open:true,section:"ai"});
 await act(async()=>button("网站项目").click()); expect(fixture.dispatch).toHaveBeenCalledWith({type:"select",id:"project"});
});
it("keeps creation and connection actions accessible in compact mode",async()=>{
 await render(true); expect(button("模型与连接")).toBeTruthy(); const create=[...host.querySelectorAll("button")].find(b=>b.getAttribute("aria-label")?.includes("创建助手"))!;
 await act(async()=>create.click()); expect(host.querySelector('[data-dialog="assistant"]')).not.toBeNull();
});
