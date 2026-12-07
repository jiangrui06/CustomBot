import { afterEach, expect, it, vi } from "vitest";
vi.mock("./env-path.ts", async original => ({...await original<typeof import("./env-path.ts")>(), findCliCandidates:()=>[]}));
vi.mock("./desktop-agent-discovery.ts",()=>({scanDesktopAgents:async()=>[]}));
vi.mock("./local-ai-apps.ts",()=>({windowsAiInventory:async()=>({executables:[],dirs:[]}),scanLocalAiApps:async()=>[]}));
vi.mock("./drivers/antigravity-runtime.ts",async original=>({...await original<typeof import("./drivers/antigravity-runtime.ts")>(),resolveAntigravityRuntime:async()=>null}));
import { discoverAi } from "./ai-adaptation.ts";
afterEach(()=>vi.unstubAllGlobals());
it("retries services without scanning installation paths and tools without HTTP probes",async()=>{
 const fetch=vi.fn(async()=>Response.json({data:[{id:"local-model"}]}));vi.stubGlobal("fetch",fetch);
 const report=vi.fn();const rows=await discoverAi({},undefined,report,"local-api");
 expect(rows).toHaveLength(2);expect(report.mock.calls.every(([event])=>event.source==="local-api")).toBe(true);
 fetch.mockClear();report.mockClear();await discoverAi({},undefined,report,"local-tools");
 expect(fetch).not.toHaveBeenCalled();expect(report.mock.calls.some(([event])=>event.source==="path")).toBe(true);
});
it.each([401,403,500,503])("does not mark HTTP %s as a discovered ready local service",async status=>{
 vi.stubGlobal("fetch",vi.fn(async()=>new Response("",{status})));
 expect((await discoverAi({})).filter(x=>x.candidate.source==="local-api")).toEqual([]);
});
it("keeps a reachable service with no models visible but unselectable",async()=>{
 vi.stubGlobal("fetch",vi.fn(async()=>Response.json({data:[]})));
 expect((await discoverAi({})).filter(x=>x.candidate.source==="local-api").map(x=>x.candidate)).toEqual([
 expect.objectContaining({name:"Ollama",selectable:false,reason:"no-models"}),expect.objectContaining({name:"LM Studio",selectable:false,reason:"no-models"})]);
});
it("accepts valid model IDs amid malformed entries without claiming login or model verification",async()=>{
 const fetch=vi.fn(async()=>Response.json({data:[null,{}, {id:3},{id:""},{id:"x".repeat(201)},{id:"local-model"}]})); vi.stubGlobal("fetch",fetch);
 const rows=(await discoverAi({})).filter(x=>x.candidate.source==="local-api"); expect(rows).toHaveLength(2);
 expect(rows[0].candidate).toMatchObject({selectable:true,models:["local-model"]}); expect(rows[0].candidate.authenticated).toBeUndefined();
 expect(fetch.mock.calls).toHaveLength(2);
});
it.each(["timeout","connection refused","redirect denied"])("tolerates %s without creating a successful connection",async message=>{
 vi.stubGlobal("fetch",vi.fn(async()=>{throw Error(message);})); expect((await discoverAi({})).filter(x=>x.candidate.source==="local-api")).toEqual([]);
});

it("distinguishes a refused local service from a failed probe",async()=>{
 vi.stubGlobal("fetch",vi.fn(async()=>{throw Object.assign(Error("fetch failed"),{cause:{code:"ECONNREFUSED"}})}));const report=vi.fn();await discoverAi({},undefined,report,"local-api");expect(report.mock.calls).toHaveLength(2);expect(report.mock.calls.every(([event])=>event.state==="unavailable")).toBe(true);
});
