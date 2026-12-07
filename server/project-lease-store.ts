import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import type { TurnOwner } from "./turn-resources.ts";
import { processAlive } from "./trae-desktop-state.ts";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

// Same CreationDate check used by browser-processes: a process created after a
// persisted claim cannot be its owner, even if Windows reused the PID.
async function processCreatedAt(pid: number): Promise<number | null> {
 if(process.platform!=="win32")return null;
 try{const {stdout}=await promisify(execFile)("powershell.exe",["-NoProfile","-NonInteractive","-Command","(Get-CimInstance Win32_Process -Filter ('ProcessId=' + [uint32]$env:OMB_PROCESS_ID)).CreationDate.ToUniversalTime().ToString('o')"],{env:{...process.env,OMB_PROCESS_ID:String(pid)},windowsHide:true,timeout:5000});const value=Date.parse(stdout.trim());return Number.isFinite(value)?value:null;}catch{return null;}
}

type Row={id:string;folder:string;owner:string;pid:number;phase:string;at:number};
function busy(error: unknown) { return typeof error === "object" && error !== null && "errcode" in error && (Number(error.errcode) & 255) === 5; }
/** Short SQLite transactions arbitrate all local server instances. Unknown executions never expire automatically. */
export class ProjectLeaseStore {
 private db:DatabaseSync; private session=randomUUID();
 private pending = new Map<string, () => void>();
 private retry?: ReturnType<typeof setTimeout>;
 private createdAt: (pid:number)=>Promise<number|null>;
 constructor(file:string, createdAt=processCreatedAt){this.createdAt=createdAt;mkdirSync(dirname(file),{recursive:true});this.db=new DatabaseSync(file,{timeout:1000});this.db.exec("CREATE TABLE IF NOT EXISTS leases(id TEXT PRIMARY KEY,folder TEXT NOT NULL,owner TEXT NOT NULL,pid INTEGER NOT NULL,phase TEXT NOT NULL,at INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS recoveries(id TEXT PRIMARY KEY,record TEXT NOT NULL,confirmedAt INTEGER NOT NULL)");this.db.exec("PRAGMA busy_timeout=0");}
 private owner(owner:TurnOwner){return JSON.stringify([this.session,owner.threadId,owner.generation]);}
 claim(resource:string,owner:TurnOwner):boolean {
  if(!resource.startsWith("project-folder:"))return true;
  const folder=resource.slice(15).replace(/\\/g,"/").replace(/\/$/,""),key=this.owner(owner);
  try { this.db.exec("BEGIN IMMEDIATE"); } catch(error) { if(busy(error))return false;throw error; }
  try {
   const rows=this.db.prepare("SELECT * FROM leases").all() as unknown as Row[];
   for(const row of rows)if(row.folder===folder || row.folder.startsWith(folder+"/") || folder.startsWith(row.folder+"/")){
    if(row.owner!==key || row.phase!=="running"){this.db.exec("COMMIT");return false;}
   }
   if(!rows.some(row=>row.folder===folder&&row.owner===key))this.db.prepare("INSERT INTO leases(id,folder,owner,pid,phase,at) VALUES(?,?,?,?,?,?)").run(randomUUID(),folder,key,process.pid,"running",Date.now());
   this.db.exec("COMMIT");return true;
  }catch(error){this.db.exec("ROLLBACK");if(busy(error))return false;throw error;}
 }
 release(resource:string,owner:TurnOwner){
  if(!resource.startsWith("project-folder:"))return;
  const folder=resource.slice(15).replace(/\\/g,"/").replace(/\/$/,""),key=this.owner(owner);
  const settled=owner.projectSettled===true;
  const release=()=>{if(settled)this.db.prepare("DELETE FROM leases WHERE folder=? AND owner=?").run(folder,key);else this.db.prepare("UPDATE leases SET phase='uncertain' WHERE folder=? AND owner=?").run(folder,key);};
  try{release();}catch(error){if(!busy(error))throw error;this.pending.set(JSON.stringify([folder,key]),release);this.scheduleRelease();}
 }
 private scheduleRelease(){if(this.retry)return;this.retry=setTimeout(()=>{this.retry=undefined;for(const [key,release] of this.pending){try{release();this.pending.delete(key);}catch(error){if(!busy(error)){this.pending.delete(key);console.error("Project lease release failed; durable hold preserved",error);}}}if(this.pending.size)this.scheduleRelease();},500);this.retry.unref();}
 private async ownerAlive(row:Row){if(!processAlive(row.pid))return false;const started=await this.createdAt(row.pid);return started===null || started<=row.at;}
 async list(){const rows=this.db.prepare("SELECT * FROM leases ORDER BY at").all() as unknown as Row[];const starts=new Map<number,Promise<number|null>>();return Promise.all(rows.map(async row=>{let ownerAlive=false;if(processAlive(row.pid)){if(!starts.has(row.pid))starts.set(row.pid,this.createdAt(row.pid));const started=await starts.get(row.pid)!;ownerAlive=started===null||started<=row.at;}let session="",threadId="";try{[session,threadId]=JSON.parse(row.owner);}catch{}return {id:row.id,folder:row.folder,pid:row.pid,phase:row.phase,at:row.at,ownerAlive,session:session.slice(0,8),threadId};}));}
 async recover(id:string,confirmedStopped:boolean){
  const observed=this.db.prepare("SELECT * FROM leases WHERE id=?").get(id) as Row|undefined;
  if(!observed || !confirmedStopped || (observed.phase==="running" && await this.ownerAlive(observed)))throw Error("请先停止占用任务并确认原工具已停止；运行中的任务不能解除占用。");
  this.db.exec("BEGIN IMMEDIATE");try{
   const row=this.db.prepare("SELECT * FROM leases WHERE id=?").get(id) as Row|undefined;
   if(!row || JSON.stringify(row)!==JSON.stringify(observed))throw Error("项目占用已变化，请重新检查。");
   this.db.prepare("INSERT INTO recoveries VALUES(?,?,?)").run(id,JSON.stringify(row),Date.now());
   this.db.prepare("DELETE FROM leases WHERE id=?").run(id);this.db.exec("COMMIT");
  }catch(error){this.db.exec("ROLLBACK");throw error;}
 }
 close(){if(this.retry)clearTimeout(this.retry);this.pending.clear();this.db.close();}
}
