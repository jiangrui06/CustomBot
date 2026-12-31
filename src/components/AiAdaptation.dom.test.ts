// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setLocale } from "@/lib/i18n";
const f = vi.hoisted(() => ({ api: vi.fn(), refresh: vi.fn(), dispatch: vi.fn() }));
vi.mock("@/state/store", () => ({ api: f.api }));
vi.mock("@/state/store-select", () => ({ useStoreActions: () => ({ refreshInstances: f.refresh, dispatch: f.dispatch }) }));
import { AiAdaptation, adaptationFailureKey, adaptationLoginKey } from "./AiAdaptation";
let container: HTMLDivElement, root: Root;
beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); setLocale("en"); f.api.mockReset(); f.dispatch.mockReset();
  f.api.mockImplementation(async (_path, init) => init?.method === "POST" ? { bot: { id: "bot-one", name: "Fixture" } } : { candidates: [{ id: "one", name: "Fixture", location: "C:/agent.exe", driver: "codex", selectable: true }, { id: "empty", name: "Ollama", location: "localhost", driver: "openai-compat", selectable: false, reason: "no-models" }], drivers: [{ id: "codex", name: "Codex" }] });
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  await act(async () => root.render(createElement(AiAdaptation)));
});
afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals(); });
const click = async (text: string) => { const b = [...container.querySelectorAll("button")].find(b => b.textContent?.includes(text)); expect(b).toBeTruthy(); await act(async () => b!.click()); };
it('uses recent login failure evidence only while the corresponding runtime is unchanged',()=>{
 const row={verification:[{state:'historical',reason:'signed_out'}]} as any;expect(adaptationLoginKey(row)).toBe('adapt.loginUnknown');row.verification[0].state='changed';expect(adaptationLoginKey(row)).toBe('adapt.loginUnknown');row.verification[0].state='historical';row.authenticated=true;expect(adaptationLoginKey(row)).toBe('adapt.signedIn');
});
it.each([['signed_out','adapt.failureAuth'],['credits','adapt.failureCredits'],['rate_limit','adapt.failureRate'],['timeout','adapt.failureTimeout']])("uses the structured %s repair direction",(reason,key)=>{
 expect(adaptationFailureKey({body:{check:{reason}}})).toBe(key);
});
it("does not suggest sign-in for a process that exits before answering",()=>{
 expect(adaptationFailureKey(new Error('background process exited 0'))).toBe('adapt.failureStartup');
 expect(adaptationFailureKey(new Error('spawn ENOENT'))).toBe('adapt.failurePath');
 expect(adaptationFailureKey(new Error('unexpected failure'))).toBe('adapt.failed');
});
it("opens the original provider settings for a missing program",async()=>{
 const configure=vi.fn();await act(async()=>root.render(createElement(AiAdaptation,{onConfigure:configure})));
 f.api.mockResolvedValueOnce({candidates:[{id:'missing',name:'Old tool',source:'configured',selectable:false,reason:'path-missing',setupInstanceId:'original'}],drivers:[]});
 await click('Auto-adapt');expect(container.textContent).toContain('retain existing Bots');
 expect(container.querySelector<HTMLInputElement>('input[type="checkbox"]')?.disabled).toBe(true);
 await click('Open provider settings');expect(configure).toHaveBeenCalledWith('original');
});
it("does not apply late scan results after cancellation",async()=>{
 let finish!:(value:unknown)=>void;f.api.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
 await click('Auto-adapt');await click('Cancel');
 await act(async()=>finish({candidates:[{id:'late',name:'Late result',selectable:true}],drivers:[]}));
 expect(container.textContent).not.toContain('Late result');
});
it("retries one source while retaining the other source and retains all rows on request failure",async()=>{
 f.api.mockResolvedValueOnce({candidates:[{id:"tool",name:"Tool old",source:"cli",selectable:true},{id:"service",name:"Service old",source:"local-api",selectable:true}],drivers:[]});
 await click("Auto-adapt");
 f.api.mockResolvedValueOnce({candidates:[{id:"service2",name:"Service new",source:"local-api",selectable:true}],drivers:[]});await click("Retry local services");
 expect(f.api.mock.lastCall?.[0]).toBe("/api/ai-adaptation?source=local-api");expect(container.textContent).toContain("Tool old");expect(container.textContent).toContain("Service new");expect(container.textContent).not.toContain("Service old");
 f.api.mockResolvedValueOnce({candidates:[{id:"tool2",name:"Tool new",source:"cli",selectable:true}],drivers:[]});await click("Retry local tools");
 expect(container.textContent).toContain("Service new");expect(container.textContent).toContain("Tool new");expect(container.textContent).not.toContain("Tool old");
 f.api.mockRejectedValueOnce(Error("unavailable"));await click("Retry local services");expect(container.textContent).toContain("Service new");expect(container.textContent).toContain("Tool new");
});
it("groups duplicate tool names without merging installations and displays diagnostic locations",async()=>{
 f.api.mockResolvedValueOnce({candidates:[{id:"a",name:"Codex",source:"cli",location:"C:/one/codex.exe",selectable:true},{id:"b",name:"Codex",source:"cli",location:"D:/two/codex.exe",selectable:true}],drivers:[],diagnostics:[{source:"path",state:"ok",elapsedMs:1,locations:["C:/one"]},{source:"windows",state:"failed",elapsedMs:2}]});
 await click("Auto-adapt");expect(container.querySelectorAll('[data-installation-group]')).toHaveLength(1);
 expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(2);
 expect(container.textContent).toContain("Scan diagnostics");expect(container.textContent).toContain("Unavailable or partial failure");expect(container.textContent).toContain("D:/two/codex.exe");
});
it("shows component evidence and explicit desktop setup without auto-selecting or connecting",async()=>{
 f.api.mockResolvedValueOnce({candidates:[{id:"wb",name:"WorkBuddy",source:"desktop",location:"C:/Apps/WorkBuddy.exe",selectable:false,reason:"missing-runtime",desktopSetup:{id:"workbuddy",executable:"C:/Apps/WorkBuddy.exe",runtimePaths:["C:/Apps/resources/cli/dist/codebuddy-lite-wb.mjs"]}}],drivers:[]});
 await click("Auto-adapt");expect(container.textContent).toContain("does not prove the app has no callable interface");
 expect(container.textContent).toContain("C:/Apps/resources/cli/dist/codebuddy-lite-wb.mjs");
 expect(container.querySelector<HTMLInputElement>('input[type="checkbox"]')?.disabled).toBe(true);
 await click("Open desktop adapter setup");
 expect(container.querySelector<HTMLInputElement>('input[placeholder*="WorkBuddy.exe"]')?.value).toBe("C:/Apps/WorkBuddy.exe");
 expect(f.api.mock.calls.some(call=>call[1]?.method==="POST")).toBe(false);
});
it("replaces the scanned verdict on failure and on retry without another scan", async () => {
  const record = { checkedAt: 1000, model: "test-model", ok: true, state: "historical" };
  f.api.mockResolvedValueOnce({ candidates: [{ id: "a", name: "Fixture", source: "cli", selectable: true, verification: [record] }], drivers: [] });
  const verdict = () => container.querySelector("[data-verification-verdict]")?.getAttribute("data-verification-verdict");
  await click("Auto-adapt");
  expect(verdict()).toBe("verified");
  expect(container.textContent).not.toContain("Discovered · Not verified");
  await act(async () => container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
  const failure = { ...record, ok: false, checkedAt: 2000, reason: "signed_out" };
  f.api.mockRejectedValueOnce(Object.assign(new Error("401"), { body: { check: { ok: false, reason: "signed_out" }, latestCheck: failure } }));
  await click("Verify and create selected");
  expect(verdict()).toBe("failed-auth");
  expect(container.textContent).toContain("Check your sign-in or API key");
  expect(container.textContent).not.toContain("Latest check: passed");
  expect(f.dispatch).not.toHaveBeenCalled();
  f.api.mockResolvedValueOnce({ bot: { id: "one", name: "Fixture" }, verified: true, existing: true, latestCheck: { ...record, checkedAt: 3000 } });
  await click("Verify and create selected");
  expect(verdict()).toBe("verified");
  expect(container.querySelectorAll("[data-verification-record]")).toHaveLength(1);
  expect(container.textContent).not.toContain("Check your sign-in or API key");
  expect(container.textContent).not.toContain("Discovered · Not verified");
  expect(f.dispatch).toHaveBeenCalledOnce();
});
it("does not attribute an old sign-in failure to a changed installation", async () => {
  const record = { checkedAt: 1000, model: "old", ok: false, reason: "signed_out", state: "changed" };
  f.api.mockResolvedValueOnce({ candidates: [{ id: "a", name: "Fixture", source: "cli", selectable: true, verification: [record] }], drivers: [] });
  await click("Auto-adapt");
  expect(container.querySelector("[data-verification-verdict]")?.getAttribute("data-verification-verdict")).toBe("unverified");
  expect(container.textContent).not.toContain("Sign in to this provider");
  expect(container.querySelector("[data-verification-record]")?.textContent).toContain("Configuration or program changed");
});
it("does not carry a scanned success over to a different model", async () => {
  const record = { checkedAt: 1000, model: "model-a", ok: true, state: "historical" };
  f.api.mockResolvedValueOnce({ candidates: [{ id: "a", name: "Fixture", source: "cli", selectable: true, verification: [record] }], drivers: [] });
  await click("Auto-adapt");
  await act(async () => container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
  const field = container.querySelector<HTMLInputElement>("input[list]")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, "model-b");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(container.querySelector("[data-verification-verdict]")).toBeNull();
  expect(container.querySelector("[data-verification-record]")?.textContent).toContain("model-a");
});
it("does not infer model verification from an existing bot response", async () => {
  await click("Auto-adapt"); await act(async () => container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
  f.api.mockResolvedValueOnce({ bot: { id: "existing", name: "Existing" }, existing: true });
  await click("Verify and create selected");
  expect(container.textContent).toContain("Discovered · Not verified");
  expect(container.textContent).not.toContain("Model reply verified");
});
it("displays changed historical verification without presenting current success",async()=>{
 f.api.mockResolvedValueOnce({candidates:[{id:"a",name:"Codex",source:"cli",location:"C:/codex.exe",selectable:true,verification:[{checkedAt:1000,model:"old-model",ok:true,state:"changed"}]}],drivers:[]});
 await click("Auto-adapt");expect(container.textContent).toContain("old-model");expect(container.textContent).toContain("Configuration or program changed");expect(container.textContent).not.toContain("Model reply verified");
});
it("scans only on demand, permits selection and creates only the selected bot", async () => {
  expect(f.api).not.toHaveBeenCalled(); await click("Auto-adapt");
  const boxes = container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'); expect(boxes[1].disabled).toBe(true);
  await act(async () => boxes[0].click()); await click("Verify and create selected");
  const post = f.api.mock.calls.find(([, init]) => init?.method === "POST"); expect(JSON.parse(post![1].body)).toEqual({ candidateId: "one", name: "Fixture", requestId: expect.any(String) });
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

it("describes a refused local endpoint without presenting a scan failure",async()=>{
 f.api.mockResolvedValueOnce({candidates:[],drivers:[],diagnostics:[{source:"local-api",state:"unavailable",elapsedMs:5,locations:["http://127.0.0.1:1234/v1"]}]});await click("Auto-adapt");expect(container.textContent).toContain("Local service is not listening");expect(container.textContent).not.toContain("Unavailable or partial failure");
});

it("identifies the failed step and retries only creation until a new verification is confirmed", async () => {
  await click("Auto-adapt");
  await act(async () => container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
  f.api.mockRejectedValueOnce(Object.assign(new Error("capacity"), { body: { phase: "create", verified: true, saved: true } }));
  await click("Verify and create selected");
  expect(container.textContent).toContain("Connection saved");
  expect(container.textContent).not.toContain("Verification did not complete");
  expect(f.dispatch).not.toHaveBeenCalled();
  f.api.mockRejectedValueOnce(Object.assign(new Error("expired"), { body: { phase: "reverify" } }));
  await click("Retry creation");
  expect(JSON.parse(f.api.mock.calls.at(-1)![1].body)).toMatchObject({ retryCreationOnly: true });
  expect(container.textContent).toContain("may use quota");
  await click("Verify and create selected");
  expect(JSON.parse(f.api.mock.calls.at(-1)![1].body)).not.toHaveProperty("retryCreationOnly");
  expect(f.dispatch).toHaveBeenCalledOnce();
});

it("reconciles a lost response using the same submission and rotates it on a new request", async () => {
  await click("Auto-adapt");
  const select = () => act(async () => container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
  await select();
  f.api.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  await click("Verify and create selected");
  const lastPost = () => JSON.parse(f.api.mock.calls.at(-1)![1].body);
  const first = lastPost();
  expect(first.requestId).toMatch(/^[a-f0-9-]{36}$/);
  expect(container.textContent).toContain("No confirmation");
  await click("Retry creation");
  expect(lastPost()).toMatchObject({ requestId: first.requestId, retryCreationOnly: true });
  expect(f.dispatch).toHaveBeenCalledOnce();
  await select();
  await click("Verify and create selected");
  expect(lastPost().requestId).not.toBe(first.requestId);
  expect(lastPost()).not.toHaveProperty("retryCreationOnly");
});
