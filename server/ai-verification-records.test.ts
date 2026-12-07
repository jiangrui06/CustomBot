import { mkdtempSync,writeFileSync,readFileSync,rmSync,mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { expect,it } from "vitest";
import { AiVerificationRecords,verificationFingerprint,verificationRuntime } from "./ai-verification-records.ts";
it.runIf(process.platform==='win32')("tracks a supported shim target and marks unresolved wrappers as unverified",()=>{
 const root=mkdtempSync(join(tmpdir(),'receipt-runtime-'));
 try{const shim=join(root,'agent.cmd'),entry=join(root,'runtime','entry.js');mkdirSync(join(root,'runtime'));writeFileSync(entry,'old');writeFileSync(shim,'@node "%~dp0runtime\\entry.js" %*');
 const cfg={driver:'customAcp',config:{cli:`"${shim}"`}};const before=verificationFingerprint(cfg);writeFileSync(entry,'new-incompatible-runtime');expect(verificationFingerprint(cfg)).not.toBe(before);
 writeFileSync(shim,'@call unknown-wrapper %*');const runtime=verificationRuntime(cfg);expect(runtime.complete).toBe(false);const store=new AiVerificationRecords();store.record('a',runtime.fingerprint,'model',true);expect(store.view('a',runtime.fingerprint,runtime.complete)?.[0].state).toBe('unverified');
 }finally{rmSync(root,{recursive:true,force:true});}
});
it("retains only structured failure reasons across restarts and config changes",()=>{
 const root=mkdtempSync(join(tmpdir(),'receipt-reasons-'));try{const file=join(root,'records.json');const store=new AiVerificationRecords(file);store.record('a','fingerprint','model',false,'signed_out');const reloaded=new AiVerificationRecords(file);expect(reloaded.view('a','fingerprint')?.[0]).toMatchObject({reason:'signed_out',state:'historical'});expect(reloaded.view('a','changed')?.[0]).toMatchObject({reason:'signed_out',state:'changed'});store.record('a','fingerprint','model',true);expect(store.view('a','fingerprint')?.[0].reason).toBeUndefined();}finally{rmSync(root,{recursive:true,force:true});}
});
it("persists bounded historical model evidence and invalidates changed credentials, files and age",()=>{
 const root=mkdtempSync(join(tmpdir(),"ai-receipts-"));
 try{
 const file=join(root,"records.json"),cli=join(root,"agent.cmd");writeFileSync(cli,"old");
 const config={driver:"customAcp",config:{cli:`"${cli}"`},environment:{KEY:"private-value"}};
 const fingerprint=verificationFingerprint(config);let now=1000;const store=new AiVerificationRecords(file,()=>now);
 store.record("one",fingerprint,"model-a",true);store.record("one",fingerprint,"model-b",false);
 expect(readFileSync(file,"utf8")).not.toContain("private-value");
 expect(new AiVerificationRecords(file,()=>now).view("one",fingerprint)).toEqual(expect.arrayContaining([expect.objectContaining({model:"model-a",ok:true,state:"historical"})]));
 expect(store.view("other",fingerprint)).toEqual([]);
 writeFileSync(cli,"replacement-program");expect(store.view("one",verificationFingerprint(config))![0].state).toBe("changed");
 expect(store.view("one",verificationFingerprint({...config,environment:{KEY:"new"}}))![0].state).toBe("changed");
 now+=86400001;expect(store.view("one",fingerprint)![0].state).toBe("expired");
 store.record("one",fingerprint,"model-a",false);expect(store.view("one",fingerprint)!.filter(x=>x.model==="model-a")).toEqual([expect.objectContaining({ok:false,state:"historical"})]);
 writeFileSync(file,"invalid");expect(new AiVerificationRecords(file).view("one",fingerprint)).toEqual([]);
 }finally{rmSync(root,{recursive:true,force:true});}
});
