import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
const denied = vi.hoisted(() => ({ path: "" }));
vi.mock("node:fs", async original => {
 const actual = await original<typeof import("node:fs")>();
 return {...actual, statSync: (...args: unknown[]) => {
   if (denied.path && String(args[0]) === denied.path) throw Object.assign(Error("denied"), {code:"EACCES"});
   return Reflect.apply(actual.statSync, actual, args);
 }};
});
import { findCliCandidates, resetPathCacheForTests, whichWin } from "./env-path.ts";
import { discoverAi } from "./ai-adaptation.ts";
import { detectLocalAiApps, scanLocalAiApps } from "./local-ai-apps.ts";

const roots: string[] = [];
const fixture = () => { const p = mkdtempSync(join(tmpdir(), "ai-environments-")); roots.push(p); return p; };
const touch = (p: string) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, "fixture: must not execute"); return p; };
afterEach(() => { denied.path=""; vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); resetPathCacheForTests(); for (const p of roots.splice(0)) rmSync(p, { recursive: true, force: true }); });

it.runIf(process.platform === "win32")("continues past an access-denied installation without changing permissions", () => {
 const root=fixture(), blocked=touch(join(root,"denied","codex.EXE")), good=touch(join(root,"allowed","codex.EXE"));
 denied.path=blocked;
 vi.stubEnv("PATHEXT",".EXE;.CMD"); expect(findCliCandidates("codex",`${dirname(blocked)};${dirname(good)}`)).toEqual([good]);
});

it.runIf(process.platform === "win32").each(["codex", "codex.exe", "claude.cmd"])("finds %s inside a quoted Unicode PATH directory without running it", name => {
  const root=join(fixture(), "用户 安装 (测试)&工具"), file=touch(join(root, name.includes(".") ? name : name+".EXE"));
  vi.stubEnv("PATHEXT", ".EXE;.CMD");
  expect(findCliCandidates(name, `"${root}"`)).toEqual([file]);
  expect(whichWin(name, {PATH:`"${root}"`,PATHEXT:".EXE;.CMD"})).toBe(file);
});
it.runIf(process.platform === "win32")("skips directories with executable names and continues to the valid shim", () => {
  const root=fixture(); mkdirSync(join(root,"codex.EXE")); const shim=touch(join(root,"codex.CMD"));
  vi.stubEnv("PATHEXT", ".EXE;.CMD"); expect(findCliCandidates("codex",root)).toEqual([shim]);
});
it.runIf(process.platform === "win32")("deduplicates case variants and repeated PATH entries", () => {
  const root=fixture(), file=touch(join(root,"codex.EXE")); vi.stubEnv("PATHEXT", ".EXE;.CMD");
  expect(findCliCandidates("codex",`${root};${root.toUpperCase()};${root}`)).toEqual([file]);
});
it.runIf(process.platform === "win32")("rescans after install and uninstall without retaining stale candidates", () => {
  const root=fixture(); vi.stubEnv("PATHEXT", ".EXE;.CMD"); expect(findCliCandidates("codex",root)).toEqual([]);
  const file=touch(join(root,"codex.CMD")); expect(findCliCandidates("codex",root)).toEqual([file]);
  rmSync(file); expect(findCliCandidates("codex",root)).toEqual([]);
});
it.each(["LOCALAPPDATA", "ProgramFiles", "ProgramFiles(x86)"])("detects WorkBuddy in isolated %s with bundled runtime", key => {
  const root=fixture(), base=key==="LOCALAPPDATA"?join(root,"Programs"):root;
  const exe=touch(join(base,"WorkBuddy","WorkBuddy.exe")); touch(join(dirname(exe),"resources/app.asar.unpacked/cli/dist/codebuddy-lite-wb.mjs"));
  expect(detectLocalAiApps({platform:"win32",env:{[key]:root},traeCli:[]})[0]).toMatchObject({state:"ready",executable:exe});
});
it("does not let an incomplete old installation hide a complete WorkBuddy installation", () => {
  const root=fixture(), stale=touch(join(root,"old","WorkBuddy.exe")), complete=touch(join(root,"用户 新版","WorkBuddy.exe"));
  touch(join(dirname(complete),"resources/app.asar.unpacked/cli/dist/codebuddy-lite-wb.mjs"));
  expect(detectLocalAiApps({platform:"win32",env:{},paths:[stale,complete],traeCli:[]})[0]).toMatchObject({state:"ready",executable:complete});
});
it.runIf(process.platform === "win32")("offers explicit Trae desktop setup without claiming CLI or login readiness", async () => {
  const root=fixture(),exe=touch(join(root,"Trae CN.exe"));
  const item=(await discoverAi({},root)).find(x=>x.candidate.name==="Trae")!;
  expect(item.candidate).toMatchObject({selectable:false,reason:"desktop-experimental",desktopSetup:{id:"trae",executable:exe}});
  expect(item.candidate.authenticated).toBeUndefined();expect(item.config).toBeUndefined();
});
it.runIf(process.platform === "win32").each(["codex","claude"])("finds %s in versioned portable directories through the shared driver inventory",async name=>{
 const folder=fixture(),cli=touch(join(folder,"release-v2","portable","bin",name+".CMD"));
 const found=await discoverAi({},folder);
 expect(found.some(item=>item.candidate.location===cli&&item.candidate.selectable)).toBe(true);
});
it("honors explicit manual selection even when another installation is complete, without mutating inventory", async () => {
  const root=fixture(), incomplete=touch(join(root,"old","WorkBuddy.exe")), complete=touch(join(root,"new","WorkBuddy.exe"));
  touch(join(dirname(complete),"resources/app.asar.unpacked/cli/dist/codebuddy-lite-wb.mjs"));
  const inventory=[complete];
  expect((await scanLocalAiApps(incomplete,inventory))[0]).toMatchObject({state:"component-missing",executable:incomplete});
  expect(inventory).toEqual([complete]);
});
it.runIf(process.platform === "win32")("folder-only Kimi discovery cannot borrow a CLI outside the selected folder", async () => {
  const root=fixture(), outside=fixture(); touch(join(root,"Kimi Code.exe")); const external=touch(join(outside,"kimi.CMD"));
  vi.stubEnv("OMB_EXTRA_PATH",outside); vi.stubEnv("PATHEXT",".EXE;.CMD");
  const fetch=vi.fn(); vi.stubGlobal("fetch",fetch);
  const row=(await discoverAi({},root)).find(x=>x.candidate.name==="Kimi Code")!;
  expect(row.installKimi).toBe(true); expect(JSON.stringify(row.config)).not.toContain(external.replaceAll("\\","\\\\")); expect(fetch).not.toHaveBeenCalled();
  touch(join(root,"bin","kimi.CMD"));
  expect((await discoverAi({},root)).find(x=>x.candidate.name==="Kimi Code")?.installKimi).toBeUndefined();
});
it.runIf(process.platform === "win32").each(["Claude", "Cursor", "Antigravity"])("keeps %s GUI-only discovery distinct from a usable CLI", async name => {
  const root=fixture(); touch(join(root,name+".exe")); touch(join(root,"resources/app.asar"));
  vi.stubGlobal("fetch", vi.fn()); const rows=await discoverAi({},root);
  expect(rows.map(x=>x.candidate)).toEqual([expect.objectContaining({name,selectable:false,reason:"missing-runtime"})]);
});
it.runIf(process.platform === "win32")("ignores missing files and executable-looking directories in an empty folder", async () => {
  const root=fixture(); mkdirSync(join(root,"codex.exe")); mkdirSync(join(root,"WorkBuddy.exe"));
  expect(await discoverAi({},root)).toEqual([]);
});
it.runIf(process.platform === "win32")("reuses a relocated Kimi CLI instead of proposing another installation", async () => {
 const root=fixture();touch(join(root,"Kimi Code.exe"));const cli=touch(join(root,"v2/tools/kimi.CMD"));
 const rows=await discoverAi({},root);
 const kimi=rows.filter(row=>row.candidate.driver==="kimiAgent");
 expect(kimi).toHaveLength(1);expect(kimi[0].installKimi).toBeUndefined();
 expect(kimi[0].config?.config).toEqual({cli:`"${cli}"`});
});
it.runIf(process.platform === "win32")("discovers a relocated Trae CLI without requiring a desktop executable",async()=>{
 const root=fixture(),cli=touch(join(root,"v2/tools/traecli.CMD"));
 expect((await discoverAi({},root)).some(row=>row.candidate.selectable&&row.candidate.location===cli)).toBe(true);
});
it.runIf(process.platform === "win32")("preserves incomplete diagnostics through the end of a scan",async()=>{
 const root=fixture();touch(join(root,"a/b/c/d/e/f/g/h/codex.CMD"));
 const events:Array<{source:string;state:string}>=[];await discoverAi({},root,event=>events.push(event));
 expect(events.filter(event=>event.source==="path").at(-1)?.state).toBe("partial");
});
it.runIf(process.platform === "win32")("lists both complete WorkBuddy installations without choosing one for the user",async()=>{
 const root=fixture();
 for(const version of ["old","new"]){touch(join(root,version,"WorkBuddy.exe"));touch(join(root,version,"resources/app/cli/dist/codebuddy-lite-wb.mjs"));}
 const rows=(await discoverAi({},root)).filter(row=>row.candidate.name==="WorkBuddy");
 expect(rows).toHaveLength(2);expect(new Set(rows.map(row=>row.candidate.id)).size).toBe(2);
});
it.runIf(process.platform === "win32")("keeps multiple Trae CLIs selectable independently",async()=>{
 const root=fixture();for(const version of ["v1","v2"])touch(join(root,version,"traecli.CMD"));
 const rows=(await discoverAi({},root)).filter(row=>row.candidate.name==="Trae");
 expect(rows).toHaveLength(2);expect(new Set(rows.map(row=>row.candidate.id)).size).toBe(2);
});
it.runIf(process.platform === "win32")("does not propose a new Kimi runtime when several existing CLIs need a choice",async()=>{
 const root=fixture();touch(join(root,"Kimi Code.exe"));for(const version of ["v1","v2"])touch(join(root,version,"kimi.CMD"));
 const rows=(await discoverAi({},root)).filter(row=>row.candidate.driver==="kimiAgent");
 expect(rows).toHaveLength(2);expect(rows.every(row=>!row.installKimi)).toBe(true);
});
it.runIf(process.platform === "win32")("reports shared desktop and CLI inventory depth limits",async()=>{
 const root=fixture();touch(join(root,"a/b/c/d/e/f/g/h/WorkBuddy.exe"));
 const events:Array<{source:string;state:string}>=[];await discoverAi({},root,event=>events.push(event));
 expect(events.filter(event=>event.source==="desktop").at(-1)?.state).toBe("partial");
});
it.runIf(process.platform === "win32").each(["Claude","Cursor"])("never promotes a deeply nested %s GUI to a CLI",async name=>{
 const root=fixture();touch(join(root,"a/b/c/d/e",name+".exe"));touch(join(root,"a/b/c/d/e/resources/app.asar"));
 const rows=await discoverAi({},root);expect(rows).toHaveLength(1);expect(rows[0].candidate).toMatchObject({name,selectable:false,source:"desktop"});
});
it.runIf(process.platform === "win32")("keeps all GUI installations even when a matching CLI exists",async()=>{
 const root=fixture();for(const dir of ["old","new"]){touch(join(root,dir,"Claude.exe"));touch(join(root,dir,"resources/app.asar"));}touch(join(root,"bin/claude.cmd"));
 const rows=await discoverAi({},root);expect(rows.filter(row=>row.candidate.source==="desktop")).toHaveLength(2);expect(rows.filter(row=>row.candidate.selectable)).toHaveLength(1);
});
it.runIf(process.platform === "win32")("retains a missing configured CLI as a repairable connection and restores its identity after reinstall",async()=>{
 const root=fixture(),cli=join(root,"gone/codex.exe");vi.stubEnv("OMB_TEST_SEALED_PATH","1");
 const config={saved:{driver:"codex",displayName:"Existing assistant",config:{cli:`"${cli}"`}}};
 const row=(await discoverAi(config,undefined,()=>{},"local-tools")).find(row=>row.instanceId==="saved");
 expect(row?.candidate).toMatchObject({selectable:false,reason:"path-missing",setupInstanceId:"saved"});
 touch(cli);
 expect((await discoverAi(config,undefined,()=>{},"local-tools")).find(row=>row.instanceId==="saved")?.candidate.selectable).toBe(true);
});
