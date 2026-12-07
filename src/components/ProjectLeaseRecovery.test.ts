// @vitest-environment happy-dom
import {act,createElement} from "react";import {createRoot} from "react-dom/client";import {expect,it,vi} from "vitest";import {setLocale} from "@/lib/i18n";
const api=vi.hoisted(()=>vi.fn());vi.mock("@/state/store",()=>({api}));import {ProjectLeaseRecovery} from "./ProjectLeaseRecovery";
it("requires explicit confirmation for uncertain holds and offers no release for a live running task",async()=>{
 vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);setLocale("en");const host=document.createElement("div"),root=createRoot(host);
 api.mockResolvedValue({leases:[{id:"running",folder:"C:/active",pid:1,phase:"running",ownerAlive:true,at:1,session:"session-a",threadId:"task-a"},{id:"unknown",folder:"C:/unknown",pid:2,phase:"uncertain",ownerAlive:true,at:1}]});
 try{await act(async()=>root.render(createElement(ProjectLeaseRecovery)));await act(async()=>host.querySelector("button")!.click());expect(host.textContent).toContain("Instance session-a · Task task-a");expect(host.querySelectorAll('input[type="checkbox"]')).toHaveLength(1);const button=[...host.querySelectorAll("button")].find(x=>x.textContent?.includes("Confirm and release"))!;expect(button.disabled).toBe(true);
 await act(async()=>host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());expect(button.disabled).toBe(false);await act(async()=>button.click());expect(api).toHaveBeenCalledWith("/api/project-leases",{method:"POST",body:JSON.stringify({id:"unknown",confirmedStopped:true})});
 }finally{await act(async()=>root.unmount());vi.unstubAllGlobals();}
});
