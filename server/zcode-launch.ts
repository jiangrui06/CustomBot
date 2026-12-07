import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import readline from "node:readline";
import { existsSync } from "node:fs";
import { DATA_DIR } from "./config.ts";

const exe = process.argv[2];
if (!exe) throw Error("ZCode installation was not detected.");
// Health probes append --version. Do not start native services and wait for ACP stdin.
if (process.argv.includes("--version")) {
  if (!existsSync(exe)) throw Error("ZCode installation was not detected.");
  console.log("CustomBot ZCode ACP adapter 0.1.0");
  process.exit(0);
}
const native = fileURLToPath(new URL("./zcode-native.cjs", import.meta.url));
const bridge = fileURLToPath(new URL("./zcode-acp.cjs", import.meta.url));
const code = `
const readline=require('node:readline');
const write=m=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',...m})+'\\n');
let runtime,acp,closing=false;
const stop=async()=>{if(closing)return;closing=true;acp?.dispose();const timer=setTimeout(()=>process.exit(1),5000);try{await runtime?.dispose()}finally{clearTimeout(timer);process.exit(0)}};
for(const s of ['SIGINT','SIGTERM'])process.on(s,stop);
const ready=require(${JSON.stringify(native)}).loadZCode(${JSON.stringify(exe)},${JSON.stringify(join(DATA_DIR, "zcode-runtime"))}).then(r=>{runtime=r;acp=require(${JSON.stringify(bridge)}).createZCodeAcp(r.services,write);return acp});
ready.catch(()=>{});
readline.createInterface({input:process.stdin}).on('line',async line=>{let m;try{m=JSON.parse(line)}catch{return}if(m.jsonrpc!=='2.0'||!m.method)return;try{const a=await ready;const result=await a.request(m.method,m.params);if(m.id!==undefined)write({id:m.id,result})}catch(e){if(m.id!==undefined)write({id:m.id,error:{code:-32000,message:String(e.message||e).slice(0,1500)}})}}).on('close',stop);
`;
const child = spawn(exe, ["--eval", code], { windowsHide: true, stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" } });
process.stdin.pipe(child.stdin);
// Native diagnostics may contain model/account internals. Only ACP frames cross the boundary.
readline.createInterface({ input: child.stdout }).on("line", line => {
  try { if (JSON.parse(line).jsonrpc === "2.0") process.stdout.write(line + "\n"); } catch { /* native logs */ }
});
child.stderr.resume();
child.on("error", () => { process.stderr.write("ZCode could not start. Re-scan its installation.\n"); process.exitCode = 1; });
child.on("exit", code => process.exit(code ?? 1));
for (const signal of ["SIGTERM", "SIGINT"] as const) process.on(signal, () => child.kill());
process.stdin.on("end", () => child.stdin.end());
