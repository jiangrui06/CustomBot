import { loadLocale } from "@/lib/i18n";
// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const fixture = vi.hoisted(() => ({ api: vi.fn(), dispatch: vi.fn() }));
vi.mock("@/state/store", () => ({ api: fixture.api, useStore: () => ({ state: { bots: [{ id: "chief", name: "主助手" }], groups: [] }, dispatch: fixture.dispatch }) }));
vi.mock("./Dialog", () => ({ Dialog: ({ children }: { children: import("react").ReactNode }) => children, field: "", primary: "" }));
import { KnowledgeDialog } from "./KnowledgeDialog";
let root: Root; let host: HTMLDivElement;
beforeEach(async () => { await loadLocale("zh"); vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); localStorage.clear(); fixture.api.mockReset(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); });
it("does not overwrite existing bindings while their request is still loading", async () => {
  let resolveBindings!: (v: {ids:string[]})=>void;
  fixture.api.mockImplementation((path: string, options?: {method:string}) => path.includes("bindings") ? options?.method === "PUT" ? Promise.resolve({ok:true}) : new Promise(resolve => {resolveBindings = resolve;}) : Promise.resolve({documents:[],libraries:[{id:"one",name:"资料",documents:1}]}));
  await act(async () => root.render(createElement(KnowledgeDialog,{onClose:vi.fn()})));
  await act(async () => {host.querySelector<HTMLButtonElement>('[aria-expanded]')!.click();});
  await act(async () => {const select=host.querySelectorAll("select")[2]!;select.value="bot:chief";select.dispatchEvent(new Event("change",{bubbles:true}));});
  expect(host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.disabled).toBe(true);
  await act(async () => resolveBindings({ids:["one"]}));
  const checkbox=host.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
  expect(checkbox.checked).toBe(true);expect(checkbox.disabled).toBe(false);
  await act(async () => checkbox.click());
  expect(fixture.api).toHaveBeenCalledWith(expect.stringContaining("bindings?scope=bot%3Achief"),{method:"PUT",body:'{"ids":[]}'});
});
it("shows a load failure without enabling unknown bindings",async()=>{
  fixture.api.mockImplementation((path:string)=>path.includes("bindings")?Promise.reject(new Error("连接中断，请重试")):Promise.resolve({documents:[],libraries:[{id:"one",name:"资料",documents:1}]}));
  await act(async()=>root.render(createElement(KnowledgeDialog,{onClose:vi.fn()})));
  await act(async()=>{host.querySelector<HTMLButtonElement>('[aria-expanded]')!.click();});
  await act(async () => {const select=host.querySelectorAll("select")[2]!;select.value="bot:chief";select.dispatchEvent(new Event("change",{bubbles:true}));});
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("连接中断");
  expect(host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.disabled).toBe(true);
});

it("renders a full page without a modal and returns to the previous chat", async()=>{
 fixture.api.mockResolvedValue({libraries:[],documents:[]});
 const onClose=vi.fn();
 await act(async()=>root.render(createElement(KnowledgeDialog,{onClose})));
 expect(host.querySelector('main[data-knowledge-page]')).not.toBeNull();
 expect(host.querySelector('dialog')).toBeNull();
 await act(async()=>host.querySelector<HTMLButtonElement>('.knowledge-page-header button')!.click());
 expect(onClose).toHaveBeenCalledOnce();
});

it("starts with the overview and remembers the user's graph preference",async()=>{
 fixture.api.mockResolvedValue({libraries:[],documents:[]});
 await act(async()=>root.render(createElement(KnowledgeDialog,{onClose:vi.fn()})));
 const toggle=host.querySelector<HTMLButtonElement>('[data-graph-toggle]')!;
 expect(toggle.getAttribute('aria-expanded')).toBe('true');
 await act(async()=>toggle.click());expect(localStorage.getItem('custombot.knowledge.graph-visible')).toBe('false');
 await act(async()=>root.render(null));
 await act(async()=>root.render(createElement(KnowledgeDialog,{onClose:vi.fn()})));
 expect(host.querySelector('[data-graph-toggle]')?.getAttribute('aria-expanded')).toBe('false');
 await act(async()=>host.querySelector<HTMLButtonElement>('[data-graph-toggle]')!.click());
 expect(localStorage.getItem('custombot.knowledge.graph-visible')).toBe('true');
});
it("opens a graph document on double-click or Enter and preserves its editor when returning", async()=>{
 localStorage.setItem('custombot.knowledge.graph-visible','true');
 fixture.api.mockImplementation(async(path:string)=>path.endsWith('/documents/a')?{id:'a',name:'计划.md',text:'真实内容'}:path.includes('/one?')?{documents:[{id:'a',name:'计划.md'}]}:{libraries:[{id:'one',name:'资料',documents:1}]});
 await act(async()=>root.render(createElement(KnowledgeDialog,{onClose:vi.fn()})));
 const node=host.querySelector('[data-node="a"]')!;
 await act(async()=>{node.dispatchEvent(new MouseEvent('click',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,330));});
 expect(host.querySelector('.graph-reader')?.textContent).toContain('真实内容');
 expect(host.querySelector('svg[aria-label]')).not.toBeNull();
 await act(async()=>node.dispatchEvent(new MouseEvent('dblclick',{bubbles:true})));
 expect(host.querySelector('.knowledge-graph-canvas')).toBeNull();
 expect(host.querySelector('[data-graph-collapsed]')).not.toBeNull();
 expect(localStorage.getItem('custombot.knowledge.graph-visible')).toBe('true');
 await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='编辑内容')!.click());
 const editor=host.querySelector('textarea');expect(editor?.value).toBe('真实内容');
 await act(async()=>host.querySelector<HTMLButtonElement>('[data-graph-toggle]')!.click());
 expect(host.querySelector('textarea')).toBe(editor);
 await act(async()=>host.querySelector('[data-node="a"]')!.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})));
 expect(host.querySelector('.knowledge-graph-canvas')).toBeNull();expect(host.querySelector('textarea')).toBe(editor);
 expect(fixture.api.mock.calls.some(([,options])=>options?.method==='PUT')).toBe(false);
});
