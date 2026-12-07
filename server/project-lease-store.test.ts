import {spawn} from "node:child_process";
import {mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {expect,it} from "vitest";
import {ProjectLeaseStore} from "./project-lease-store.ts";
import {TurnResources} from "./turn-resources.ts";
it("arbitrates overlapping folders across server instances and retains uncertain releases",async()=>{
 const root=mkdtempSync(join(tmpdir(),"project-leases-")),file=join(root,"leases.db"),a=new ProjectLeaseStore(file),b=new ProjectLeaseStore(file);
 try{
 const left=new TurnResources(a),right=new TurnResources(b),owner={threadId:"one",generation:"1",projectSettled:false},other={threadId:"two",generation:"1",projectSettled:true},folder="project-folder:C:/test";
 expect(left.claim(folder,owner)).toBe(true);expect(right.claim(folder+"/child",other)).toBe(false);expect(right.claim(folder+"-independent",other)).toBe(true);right.release(other);
 await expect(b.recover((await a.list())[0].id,true)).rejects.toThrow();left.release(owner);expect((await a.list())[0].phase).toBe("uncertain");expect(right.claim(folder,other)).toBe(false);
 await expect(b.recover((await a.list())[0].id,false)).rejects.toThrow();await b.recover((await a.list())[0].id,true);
 expect(right.claim(folder,other)).toBe(true);left.release(owner);expect(await b.list()).toHaveLength(1);right.release(other);expect(await a.list()).toEqual([]);
 }finally{a.close();b.close();rmSync(root,{recursive:true,force:true});}
});
it("keeps a killed process's committed lease until explicit recovery, then permits a new process",async()=>{
 const root=mkdtempSync(join(tmpdir(),"project-crash-")),file=join(root,"leases.db");const store=new ProjectLeaseStore(file);
 const script=`import {ProjectLeaseStore} from ${JSON.stringify(new URL("./project-lease-store.ts",import.meta.url).href)};const store=new ProjectLeaseStore(process.argv[1]);if(!store.claim('project-folder:C:/isolated',{threadId:'child',generation:'one'}))process.exit(2);console.log('held');setInterval(()=>{},1000);`;
 const child=spawn(process.execPath,["--experimental-strip-types","--input-type=module","-e",script,file],{stdio:["ignore","pipe","pipe"],windowsHide:true});
 try{
 await new Promise<void>((resolve,reject)=>{child.stdout!.once("data",()=>resolve());child.once("error",reject);child.once("exit",code=>reject(Error(`early exit ${code}`)));});
 expect(store.claim("project-folder:C:/isolated/sub",{threadId:"parent",generation:"1"})).toBe(false);
 const exited=new Promise<void>(resolve=>child.once("exit",()=>resolve()));child.kill();await exited;
 const row=(await store.list())[0];expect(row.ownerAlive).toBe(false);expect(store.claim("project-folder:C:/isolated",{threadId:"new",generation:"2"})).toBe(false);
 await store.recover(row.id,true);const owner={threadId:"new",generation:"2",projectSettled:true};expect(store.claim("project-folder:C:/isolated",owner)).toBe(true);store.release("project-folder:C:/isolated",owner);
 }finally{if(child.exitCode===null)child.kill();store.close();rmSync(root,{recursive:true,force:true,maxRetries:5,retryDelay:100});}
});

it("waits asynchronously on a real SQLite writer and retries a busy completed release",async()=>{
 const root=mkdtempSync(join(tmpdir(),"lease-busy-")),file=join(root,"leases.db"),store=new ProjectLeaseStore(file);
 const owner={threadId:"held",generation:"one",projectSettled:true};store.claim("project-folder:C:/held",owner);
 const child=spawn(process.execPath,["--input-type=module","-e",`import {DatabaseSync} from 'node:sqlite';const db=new DatabaseSync(process.argv[1]);db.exec('BEGIN IMMEDIATE');console.log('locked');setTimeout(()=>{db.exec('ROLLBACK');db.close()},1600);`,file],{stdio:["ignore","pipe","pipe"],windowsHide:true});
 try{await new Promise<void>((r,j)=>{child.stdout!.once("data",()=>r());child.once("error",j)});let heartbeat=false;setTimeout(()=>heartbeat=true,20);const begin=Date.now();expect(store.claim("project-folder:C:/other",{threadId:"new",generation:"one"})).toBe(false);expect(Date.now()-begin).toBeLessThan(500);expect(()=>store.release("project-folder:C:/held",owner)).not.toThrow();await new Promise(r=>setTimeout(r,50));expect(heartbeat).toBe(true);await new Promise<void>(r=>child.exitCode!==null?r():child.once("exit",()=>r()));await new Promise(r=>setTimeout(r,600));expect(await store.list()).toEqual([]);expect(store.claim("project-folder:C:/other",owner)).toBe(true);store.release("project-folder:C:/other",owner);}
 finally{child.kill();store.close();rmSync(root,{recursive:true,force:true,maxRetries:5});}
});

it("rejects a reused PID identity but preserves unknown live ownership",async()=>{
 const root=mkdtempSync(join(tmpdir(),"lease-identity-")),file=join(root,"leases.db");const store=new ProjectLeaseStore(file,async()=>Date.now()+10000);
 try{store.claim("project-folder:C:/identity",{threadId:"original-thread",generation:"one"});const row=(await store.list())[0];expect(row.ownerAlive).toBe(false);expect(row.threadId).toBe("original-thread");await store.recover(row.id,true);expect(await store.list()).toEqual([]);}finally{store.close();}
 const unknown=new ProjectLeaseStore(file,async()=>null);try{unknown.claim("project-folder:C:/unknown",{threadId:"unknown",generation:"one"});const row=(await unknown.list())[0];expect(row.ownerAlive).toBe(true);await expect(unknown.recover(row.id,true)).rejects.toThrow();}finally{unknown.close();rmSync(root,{recursive:true,force:true});}
});
