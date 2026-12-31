import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import type { TurnOwner } from "./turn-resources.ts";
import type { Message } from "./store.ts";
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
type LeasedTurn = Row & { turnId: string };
function overlapping(a: string, b: string) {
  return a === b || a.startsWith(b + "/") || b.startsWith(a + "/");
}
function leaseThread(row: Row): string | undefined {
  try {
    const owner: unknown = JSON.parse(row.owner);
    if (Array.isArray(owner) && owner.length === 3 && owner.every(x => typeof x === "string" && x)) return owner[1];
  } catch { /* Unreadable records must stay locked. */ }
}
function busy(error: unknown) { return typeof error === "object" && error !== null && "errcode" in error && (Number(error.errcode) & 255) === 5; }
/** Short SQLite transactions arbitrate all local server instances. Unknown executions never expire automatically. */
export class ProjectLeaseStore {
 private db:DatabaseSync; private session=randomUUID();
 private pending = new Map<string, () => void>();
 private retry?: ReturnType<typeof setTimeout>;
 private createdAt: (pid:number)=>Promise<number|null>;
 constructor(file:string, createdAt=processCreatedAt){
  this.createdAt=createdAt;
  mkdirSync(dirname(file),{recursive:true});
  this.db=new DatabaseSync(file,{timeout:1000});
  this.db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS leases(id TEXT PRIMARY KEY,folder TEXT NOT NULL,owner TEXT NOT NULL,pid INTEGER NOT NULL,phase TEXT NOT NULL,at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS recoveries(id TEXT PRIMARY KEY,record TEXT NOT NULL,confirmedAt INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS lease_turns(
      leaseId TEXT PRIMARY KEY REFERENCES leases(id) ON DELETE CASCADE,
      profile TEXT NOT NULL, turnId TEXT NOT NULL
    );
    PRAGMA busy_timeout=0;
  `);
 }
 private owner(owner:TurnOwner){return JSON.stringify([this.session,owner.threadId,owner.generation]);}
 /** A synchronous completion can arrive during Stop quarantine. Accept only its bound owner. */
 settleTurn(owner: TurnOwner | undefined, turnId: string | undefined) {
  if (owner && turnId && owner.projectTurnId === turnId) owner.projectSettled = true;
 }
 /** Bind a provider identity to the existing claim, never to a later attempt in the same thread. */
 bindTurn(owner: TurnOwner, profile: string, turnId: string) {
  if (!turnId || owner.projectSettled || owner.projectTurnId) return;
  owner.projectTurnId = turnId;
  const key = this.owner(owner);
  const write = () => {
    this.db.prepare(`INSERT OR IGNORE INTO lease_turns(leaseId,profile,turnId)
      SELECT id,?,? FROM leases WHERE owner=? AND phase='running'`).run(profile, turnId, key);
  };
  try { write(); } catch (error) {
    if (!busy(error)) throw error;
    this.pending.set("bind:" + key, write);
    this.scheduleRelease();
  }
 }
 /** With this profile exclusively open, reconcile a crash between the terminal message
  * commit and the lease deletion. Neither a dead PID nor a teammate's completion is proof. */
 reconcile(profile: string, messages: (threadId: string) => readonly Message[]) {
  const rows = this.db.prepare(`SELECT l.*, t.turnId FROM leases l JOIN lease_turns t ON t.leaseId=l.id
    WHERE t.profile=? AND l.phase='running'`).all(profile) as unknown as LeasedTurn[];
  for (const row of rows) {
    const threadId = leaseThread(row);
    if (!threadId || processAlive(row.pid)) continue;
    const receipt = messages(threadId).some(m => m.role === "bot" && m.kind === "text" &&
      m.turnId === row.turnId && m.turnTerminal === true && typeof m.turnSucceeded === "boolean" &&
      m.at >= row.at && (m.turnCompletedAt ?? 0) >= m.at);
    if (!receipt) continue;
    const drop = () => {
      this.db.prepare(`DELETE FROM leases WHERE id=? AND owner=? AND phase='running' AND
        EXISTS(SELECT 1 FROM lease_turns WHERE leaseId=? AND profile=? AND turnId=?)`)
        .run(row.id, row.owner, row.id, profile, row.turnId);
    };
    try { drop(); } catch (error) {
      if (!busy(error)) throw error;
      this.pending.set("reconcile:" + row.id, drop);
      this.scheduleRelease();
    }
  }
 }
 /** Waiting helps a live owner only. An unresolved hold has a separate explicit recovery path. */
 needsReview(resource: string): boolean {
  const folder = resource.slice("project-folder:".length).replace(/\\/g, "/").replace(/\/$/, "");
  try {
    const rows = this.db.prepare("SELECT * FROM leases").all() as unknown as Row[];
    return rows.some(row => overlapping(row.folder, folder) && !this.pending.has("reconcile:" + row.id) &&
      (row.phase !== "running" || !processAlive(row.pid)));
  } catch (error) {
    if (busy(error)) return false;
    throw error;
  }
 }
 claim(resource:string,owner:TurnOwner):boolean {
  if(!resource.startsWith("project-folder:"))return true;
  const folder=resource.slice(15).replace(/\\/g,"/").replace(/\/$/,""),key=this.owner(owner);
  try { this.db.exec("BEGIN IMMEDIATE"); } catch(error) { if(busy(error))return false;throw error; }
  try {
   const rows=this.db.prepare("SELECT * FROM leases").all() as unknown as Row[];
   for(const row of rows)if(overlapping(row.folder,folder)){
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
