// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { setLocale } from "@/lib/i18n";
const api = vi.hoisted(() => vi.fn());
vi.mock("@/state/store", () => ({ api }));
import { TraeRecovery } from "./TraeRecovery";
it('selects the original installation task explicitly before inspecting it',async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);setLocale('en');api.mockReset();
 api.mockResolvedValueOnce({task:null,recoverable:false,reason:'select-task',targets:[{targetId:'a',task:{task:'old installation'}},{targetId:'b',task:{task:'other installation'}}]}).mockResolvedValueOnce({targetId:'a',task:{task:'old installation'},recoverable:false,reason:'unconfirmed'});
 const el=document.createElement('div'),root=createRoot(el);document.body.append(el);
 try{await act(async()=>root.render(createElement(TraeRecovery)));await act(async()=>el.querySelector('button')!.click());expect(el.textContent).toContain('Select the original');await act(async()=>[...el.querySelectorAll('button')].find(b=>b.textContent?.includes('old installation'))!.click());expect(api.mock.lastCall?.[0]).toBe('/api/instances/trae-desktop/recovery?targetId=a');}
 finally{await act(async()=>root.unmount());el.remove();api.mockReset();vi.unstubAllGlobals();}
});
it("requires inspection and explicit acknowledgement before recovery, without sending a task", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); setLocale("en");
  const el = document.createElement("div"); document.body.append(el); const root = createRoot(el);
  try {
    api.mockResolvedValueOnce({ task: { task: "original", revision: "abc", cwd: "C:/project", phase: "uncertain" }, recoverable: true, reason: "matched-result", answer: "Original reply" }).mockResolvedValueOnce({ receipt: {} });
    await act(async () => root.render(createElement(TraeRecovery)));
    expect(api).not.toHaveBeenCalled();
    await act(async () => el.querySelector("button")!.click());
    expect(el.textContent).toContain("Original reply");
    const release = el.querySelectorAll("button")[1]; expect(release.disabled).toBe(true);
    await act(async () => el.querySelector<HTMLInputElement>("input")!.click());
    await act(async () => release.click());
    expect(api.mock.calls[1]).toEqual(["/api/instances/trae-desktop/recovery", { method: "POST", body: JSON.stringify({ revision: "abc", confirmed: true }) }]);
    expect(el.textContent).toContain("original task was not resent");
  } finally { await act(async () => root.unmount()); el.remove(); vi.unstubAllGlobals(); }
});
