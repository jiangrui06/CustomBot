import { readFileSync, statSync } from "node:fs";
import { isAbsolute, dirname, join } from "node:path";
import { z } from "zod";
import { writeFileAtomic } from "./atomic.ts";
import { adaptationHash, aiConfigIdentity } from "./ai-adaptation.ts";
import { findCliCandidates, splitCliString, resolveCliSpawn } from "./env-path.ts";
import { AI_TEST_REASONS, type AiTestReason } from "../shared/ai-ranking.ts";
import type { InstanceConfig } from "./contracts.ts";
import type { AiCandidate } from "../shared/ai-adaptation.ts";
import { BUILT_IN_DRIVERS } from "./drivers/builtIn.ts";

const schema=z.array(z.object({instanceId:z.string(),fingerprint:z.string(),checkedAt:z.number().finite(),model:z.string(),ok:z.boolean(),reason:z.enum(AI_TEST_REASONS).optional()})).max(500);
type RecordRow=z.infer<typeof schema>[number];
/** No account files or replies are retained. File metadata detects replacement at the same CLI path. */
export function verificationRuntime(config: InstanceConfig) {
 const cli=(config.config as {cli?:string})?.cli || (BUILT_IN_DRIVERS.find(driver=>driver.driverKind===config.driver)?.defaultConfig() as {cli?:string})?.cli;
 const tokens=cli ? splitCliString(cli) : [];
 const resolved=cli ? resolveCliSpawn(cli,[],{...process.env,...config.environment}) : undefined;
 const paths=tokens.map((token,index)=>index===0 ? findCliCandidates(token)[0] ?? token : token).filter(isAbsolute);
 if(resolved)paths.push(...[resolved.command,...resolved.args].filter(isAbsolute));
 // Reuse the launcher's supported shim resolution; never execute a wrapper.
 // Package metadata captures npm upgrades even when the outer .cmd is unchanged.
 for(const path of [...paths]) {let dir=dirname(path);for(let depth=0;depth<4;depth++){paths.push(join(dir,"package.json"));const parent=dirname(dir);if(parent===dir)break;dir=parent;}}
 const files=[...new Set(paths)].map(path=>{
  try { const stat=statSync(path); return [path,stat.size,stat.mtimeMs]; } catch { return [path,"missing"]; }
 });
 const complete=!resolved || !/\.(cmd|bat|ps1)$/i.test(resolved.command);
 return {fingerprint:adaptationHash({identity:aiConfigIdentity(config),files}),complete};
}
export const verificationFingerprint=(config:InstanceConfig)=>verificationRuntime(config).fingerprint;
export class AiVerificationRecords {
 private rows: RecordRow[]=[];
 private file?: string;
 private now:()=>number;
 constructor(file?: string, now:()=>number=Date.now) {
  this.file=file; this.now=now;
  if(file)try {this.rows=schema.parse(JSON.parse(readFileSync(file,"utf8")));}catch{/* Invalid history is not a successful check. */}
 }
 record(instanceId:string, fingerprint:string, model:string, ok:boolean, reason?:AiTestReason) {
  const row={instanceId,fingerprint,model,ok,checkedAt:this.now(),...(!ok&&reason?{reason}:{})};
  this.rows=[row,...this.rows.filter(r=>r.instanceId!==instanceId || r.model!==model)].slice(0,500);
  if(this.file)writeFileAtomic(this.file,JSON.stringify(this.rows),{mode:0o600});
  return row;
 }
 view(instanceId:string, fingerprint:string, complete=true):AiCandidate["verification"] {
  return this.rows.filter(row=>row.instanceId===instanceId).slice(0,20).map(({checkedAt,model,ok,reason,fingerprint:old})=>({checkedAt,model,ok,...(reason?{reason}:{}),state:old!==fingerprint?"changed":!complete?"unverified":this.now()-checkedAt>86400000?"expired":"historical"}));
 }
}
