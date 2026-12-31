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
it("shows only the new library after creation even if the previous library responds last", async () => {
  const old = { id: "old", name: "旧库", documents: 1 };
  const next = { id: "new", name: "新库", documents: 0 };
  const doc = { id: "original", name: "只有旧库有.md", text: "旧库内容" };
  let created = false;
  let releaseOld!: () => void;
  const delayed = new Promise<void>(resolve => { releaseOld = resolve; });
  fixture.api.mockImplementation(async (path: string, options?: { method?: string }) => {
    if (path.split("?")[0]!.endsWith("/documents/original")) return doc;
    if (path.endsWith("/old/graph")) return { nodes: [{ id: doc.id, name: doc.name }], links: [] };
    if (path.endsWith("/old?all=1")) {
      if (created) await delayed;
      return { documents: [doc] };
    }
    if (path.endsWith("/new?all=1")) return { documents: [] };
    if (options?.method === "POST") { created = true; return { id: next.id }; }
    return { libraries: created ? [old, next] : [old] };
  });
  await act(async () => root.render(createElement(KnowledgeDialog, { onClose: vi.fn() })));
  await act(async () => host.querySelector<HTMLSelectElement>(".knowledge-library-heading select")!.dispatchEvent(new Event("change", { bubbles: true })));
  expect(host.querySelector(".knowledge-file-open")?.textContent).toContain(doc.name);
  await act(async () => host.querySelector<HTMLButtonElement>(".knowledge-file-open")!.click());
  expect(host.querySelector(".graph-reader")?.textContent).toContain(doc.text);
  await act(async () => host.querySelector<HTMLButtonElement>(".knowledge-file-tools button")!.click());
  const form = host.querySelector<HTMLFormElement>("[data-custombot-library-create]")!;
  await act(async () => {
    const input = form.querySelector("input")!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, next.name);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => form.querySelector("button")!.click());
  await act(async () => { releaseOld(); await delayed; });
  expect(host.querySelector<HTMLSelectElement>(".knowledge-library-heading select")!.value).toBe(next.id);
  expect(host.querySelector(".knowledge-file-open")).toBeNull();
  expect(host.querySelector(".knowledge-file-delete")).toBeNull();
  expect(host.querySelector(".graph-reader")).toBeNull();
  expect(host.querySelector("[data-node]")).toBeNull();
  expect(fixture.api.mock.calls.filter(([url]) => url.endsWith("/old?all=1"))).toHaveLength(1);
});
it("ignores a delayed response after switching and keeps a new note in its original library", async () => {
  const a = { id: "a", name: "旧库", documents: 1 };
  const b = { id: "b", name: "新库", documents: 1 };
  let release!: () => void;
  const delayed = new Promise<void>(resolve => { release = resolve; });
  localStorage.setItem("custombot.knowledge.graph-visible", "false");
  fixture.api.mockImplementation(async (path: string) => {
    if (path.endsWith("/a?all=1")) { await delayed; return { documents: [{ id: "a1", name: "旧文档.md" }] }; }
    if (path.endsWith("/b?all=1")) return { documents: [{ id: "b1", name: "新文档.md" }] };
    return { libraries: [a, b] };
  });
  await act(async () => root.render(createElement(KnowledgeDialog, { onClose: vi.fn() })));
  const select = host.querySelector<HTMLSelectElement>(".knowledge-library-heading select")!;
  await act(async () => { select.value = b.id; select.dispatchEvent(new Event("change", { bubbles: true })); });
  await act(async () => { release(); await delayed; });
  expect(host.querySelector(".knowledge-file-open")?.textContent).toBe("新文档.md");
  await act(async () => host.querySelector<HTMLButtonElement>(".knowledge-entry-controls button")!.click());
  expect(select.disabled).toBe(true);
  await act(async () => host.querySelector<HTMLButtonElement>(".knowledge-inline-form button[type=button]")!.click());
  expect(select.disabled).toBe(false);
});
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

it("offers a read-only retry of failed bindings and keeps access locked until the result", async () => {
  const bindings = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ ids:["one"] });
  fixture.api.mockImplementation(async (path: string) => path.includes("/bindings") ? bindings()
    : { libraries:[{ id:"one", name:"资料" }], documents:[] });
  await act(async () => root.render(createElement(KnowledgeDialog, { onClose:vi.fn() })));
  const access = host.querySelector<HTMLButtonElement>(".knowledge-file-tools button:last-child")!;
  await act(async () => access.click());
  const select = host.querySelector<HTMLSelectElement>(".knowledge-manage select")!;
  expect(document.activeElement).toBe(select);
  await act(async () => { select.value = "bot:chief"; select.dispatchEvent(new Event("change", { bubbles:true })); });
  const box = () => host.querySelector<HTMLInputElement>('.knowledge-manage input[type="checkbox"]')!;
  expect(box().disabled).toBe(true);
  await act(async () => host.querySelector<HTMLButtonElement>(".knowledge-manage .knowledge-retry button")!.click());
  expect(box().checked).toBe(true);
  expect(box().disabled).toBe(false);
  expect(bindings).toHaveBeenCalledTimes(2);
  expect(fixture.api.mock.calls.every(([, init]) => !init?.method)).toBe(true);
  await act(async () => select.dispatchEvent(new KeyboardEvent("keydown", { key:"Escape", bubbles:true })));
  expect(host.querySelector(".knowledge-manage")).toBeNull();
  expect(document.activeElement).toBe(access);
});

it("displays only matches in the active view and returns focus on clearing the file filter", async () => {
  localStorage.setItem("custombot.knowledge.graph-visible", "false");
  fixture.api.mockResolvedValue({ libraries:[{ id:"one", name:"资料" }],
    documents:[{ id:"a", name:"Plan.md" }, { id:"b", name:"old.md", deleted:1 }] });
  await act(async () => root.render(createElement(KnowledgeDialog, { onClose:vi.fn() })));
  const input = host.querySelector<HTMLInputElement>(".knowledge-search input")!;
  const query = (value:string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles:true }));
  });
  await query(" plan ");
  expect(host.querySelector(".knowledge-file-open")?.textContent).toBe("Plan.md");
  await query("old");
  expect(host.querySelector(".knowledge-file-open")).toBeNull();
  expect(host.querySelector(".knowledge-file-empty")?.textContent).toContain("没有匹配");
  expect(host.querySelector(".knowledge-library-footer")?.textContent).toContain("0 / 1");
  await act(async () => host.querySelector<HTMLButtonElement>(".knowledge-search button")!.click());
  expect(input.value).toBe("");
  expect(document.activeElement).toBe(input);
  expect(host.querySelector(".knowledge-file-open")?.textContent).toBe("Plan.md");
});

it("recovers from a failed library read and exposes the first file action on an empty library", async () => {
  fixture.api.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({
    libraries:[{ id:"one", name:"资料" }], documents:[],
  });
  await act(async () => root.render(createElement(KnowledgeDialog, { onClose:vi.fn() })));
  expect(host.querySelector(".knowledge-file-empty")).toBeNull();
  await act(async () => host.querySelector<HTMLButtonElement>(".knowledge-retry button")!.click());
  expect(host.querySelector("[role=alert]")).toBeNull();
  await act(async () => host.querySelector<HTMLButtonElement>(".knowledge-page-empty button")!.click());
  expect(document.activeElement).toBe(host.querySelector(".knowledge-inline-form input"));
  expect(fixture.api.mock.calls.every(([, init]) => !init?.method)).toBe(true);
});

it("moves between tabs with arrow keys without discarding the file view until activation", async () => {
  fixture.api.mockResolvedValue({ libraries:[], documents:[] });
  await act(async () => root.render(createElement(KnowledgeDialog, { onClose:vi.fn() })));
  const tabs = host.querySelectorAll<HTMLButtonElement>('[role="tab"]');
  await act(async () => tabs[0]!.dispatchEvent(new KeyboardEvent("keydown", { key:"ArrowRight", bubbles:true })));
  expect(document.activeElement).toBe(tabs[1]);
  expect(tabs[0]!.getAttribute("aria-selected")).toBe("true");
  await act(async () => tabs[1]!.dispatchEvent(new KeyboardEvent("keydown", { key:"Home", bubbles:true })));
  expect(document.activeElement).toBe(tabs[0]);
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
 fixture.api.mockImplementation(async(path:string)=>path.endsWith('/one/graph')?{nodes:[{id:'a',name:'计划.md'}],links:[]}:path.split('?')[0]!.endsWith('/documents/a')?{id:'a',name:'计划.md',text:'真实内容'}:path.includes('/one?')?{documents:[{id:'a',name:'计划.md'}]}:{libraries:[{id:'one',name:'资料',documents:1}]});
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

it("scopes a pending rename to the selected document and keeps it separate from the library name", async () => {
  const docs = [{ id:"first", name:"one.md" }, { id:"second", name:"two.md" }];
  const post = vi.fn();
  fixture.api.mockImplementation(async (path: string, options?: RequestInit) => {
    if (options?.method === "POST") return post(path, JSON.parse(String(options.body)));
    if (path.endsWith("/demo?all=1")) return {documents:docs};
    if (path.includes("/documents/")) return {...docs.find(d => path.split("?")[0]!.endsWith(d.id)), text:"hello"};
    return {libraries:[{id:"demo", name:"资料"}]};
  });
  localStorage.setItem("custombot.knowledge.graph-visible","false");
  await act(async () => root.render(createElement(KnowledgeDialog,{onClose:vi.fn()})));
  const open = (i:number) => act(async () => host.querySelectorAll<HTMLButtonElement>(".knowledge-file-open")[i]!.click());
  const field = () => host.querySelector<HTMLInputElement>(".knowledge-rename input")!;
  const fill = (input: HTMLInputElement, value:string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!.call(input,value);
    input.dispatchEvent(new Event("input",{bubbles:true}));
  });
  await open(0);
  await fill(field(),"new-first.md");
  await act(async () => host.querySelector<HTMLButtonElement>(".knowledge-file-tools button")!.click());
  const library = host.querySelector<HTMLInputElement>(".knowledge-manage .knowledge-entry-controls input")!;
  expect(library.value).toBe("");
  await fill(library,"new library");
  expect(field().value).toBe("new-first.md");
  await open(1);
  expect(field().value).toBe("");
  const submit = host.querySelector<HTMLButtonElement>(".knowledge-rename button")!;
  expect(submit.disabled).toBe(true);
  await fill(field(),"new-second.md");
  await act(async () => submit.click());
  expect(post).toHaveBeenCalledWith("/api/custombot/knowledge/documents/second/manage", {action:"rename",name:"new-second.md"});
  expect(library.value).toBe("new library");
});

it("keeps the library request id for an ambiguous retry and changes it after acceptance", async () => {
  const ids: string[] = [];
  fixture.api.mockImplementation(async (_path: string, options?: RequestInit) => {
    if (options?.method === "POST") {
      ids.push(JSON.parse(String(options.body)).requestId);
      if (ids.length === 1) throw new TypeError("connection interrupted");
      return {id:"library-" + ids.length};
    }
    return {libraries:[],documents:[]};
  });
  await act(async () => root.render(createElement(KnowledgeDialog,{onClose:vi.fn()})));
  await act(async () => host.querySelector<HTMLButtonElement>(".knowledge-file-tools button")!.click());
  const form = host.querySelector<HTMLFormElement>("[data-custombot-library-create]")!;
  const enter = () => act(async () => {
    const input = form.querySelector("input")!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!.call(input,"same");
    input.dispatchEvent(new Event("input",{bubbles:true}));
  });
  const submit = () => act(async () => form.querySelector("button")!.click());
  await enter(); await submit(); await submit(); await enter(); await submit();
  expect(ids).toHaveLength(3);
  expect(ids[0]).toMatch(/^[a-f0-9-]{36}$/i);
  expect(ids[1]).toBe(ids[0]);
  expect(ids[2]).not.toBe(ids[0]);
});

async function newDocument(post = vi.fn(), receipt = vi.fn()) {
  localStorage.setItem("custombot.knowledge.graph-visible", "false");
  fixture.api.mockImplementation(async (path: string, options?: RequestInit) => {
    if (options?.method === "POST") return post(JSON.parse(String(options.body)));
    if (path.includes("/receipts/")) return receipt(path, options);
    if (path.endsWith("/one?all=1")) return { documents: post.mock.calls.length ? [{ id:"doc", name:"file.md" }] : [] };
    return { libraries:[{id:"one", name:"Test", documents:0}] };
  });
  await act(async () => root.render(createElement(KnowledgeDialog, { onClose: vi.fn() })));
  await act(async () => host.querySelector<HTMLButtonElement>(".knowledge-entry-controls button")!.click());
  const form = host.querySelector<HTMLFormElement>(".knowledge-inline-form")!;
  const fill = (selector:string, value:string) => act(async () => {
    const input = form.querySelector(selector)!;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles:true }));
  });
  await fill("input", "file.md");
  await fill("textarea", "submitted");
  return { form, fill, submit: () => act(async () => form.querySelector("button")!.click()) };
}

it.each(["input", "textarea"])("keeps newer %s while acknowledging the old document and guards a continuation", async field => {
  const first = Promise.withResolvers<{id:string}>();
  const post = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue({id:"next"});
  const { form, fill, submit } = await newDocument(post);
  await submit();
  await fill(field, "changed.md");
  await act(async () => first.resolve({id:"doc"}));
  expect(form.isConnected).toBe(true);
  expect(form.querySelector<HTMLInputElement>(field)?.value).toBe("changed.md");
  await submit();
  const continuation = post.mock.calls[1]![0];
  expect(continuation.requestId).not.toBe(post.mock.calls[0]![0].requestId);
  if (field === "textarea") {
    expect(continuation).toMatchObject({overwrite:true, expectedDocument:{id:"doc",text:"submitted"},text:"changed.md"});
  } else {
    expect(continuation).toMatchObject({overwrite:false, name:"changed.md"});
    expect(continuation.expectedDocument).toBeUndefined();
  }
  expect(form.isConnected).toBe(false);
});

it("confirms a lost new document response by operation and refreshes the list without another POST", async () => {
  const post = vi.fn().mockRejectedValue(new TypeError("connection dropped"));
  const receipt = vi.fn().mockResolvedValue({id:"doc",libraryId:"one"});
  const { form, submit } = await newDocument(post, receipt);
  await submit();
  const id = post.mock.calls[0]![0].requestId;
  expect(id).toMatch(/^[0-9a-f-]{36}$/i);
  expect(receipt).toHaveBeenCalledWith("/api/custombot/knowledge/receipts/" + id, {cache:"no-store"});
  expect(post).toHaveBeenCalledOnce();
  expect(host.querySelector(".knowledge-file-open")?.textContent).toContain("file.md");
  expect(form.isConnected).toBe(false);
  expect(host.querySelector("[role=alert]")).toBeNull();
});

it("rejects a mismatched receipt, preserves the form and uses the same request for a manual retry", async () => {
  const post = vi.fn().mockRejectedValueOnce(new TypeError("offline")).mockResolvedValue({id:"doc"});
  const receipt = vi.fn().mockResolvedValue({id:"other",libraryId:"two"});
  const { form, submit } = await newDocument(post, receipt);
  await submit();
  expect(host.querySelector("[role=alert]")).not.toBeNull();
  expect(form.querySelector("textarea")!.value).toBe("submitted");
  await submit();
  expect(post.mock.calls[0]![0].requestId).toBeTruthy();
  expect(post.mock.calls[0]).toEqual(post.mock.calls[1]);
  expect(form.isConnected).toBe(false);
});

it("retains the first operation through offline edits until a guarded continuation is possible", async () => {
  const post = vi.fn().mockRejectedValueOnce(new TypeError("lost response")).mockResolvedValue({id:"doc"});
  const receipt = vi.fn().mockRejectedValueOnce(new TypeError("offline"))
    .mockRejectedValueOnce(new TypeError("still offline")).mockResolvedValue({id:"doc",libraryId:"one"});
  const { form, fill, submit } = await newDocument(post, receipt);
  await submit();
  await fill("textarea", "after");
  await submit();
  expect(post).toHaveBeenCalledOnce();
  expect(form.querySelector("textarea")!.value).toBe("after");
  await submit();
  expect(new Set(receipt.mock.calls.map(([path]) => path)).size).toBe(1);
  expect(post.mock.calls[1]![0]).toMatchObject({overwrite:true,expectedDocument:{id:"doc",text:"submitted"},text:"after"});
  expect(form.isConnected).toBe(false);
});
