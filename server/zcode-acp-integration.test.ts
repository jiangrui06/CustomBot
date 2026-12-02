import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { CustomAcpDriver } from "./drivers/acp/custom.ts";
import { checkEngine } from "./engine-check.ts";

it.each([false, true])("uses the actual ACP transport and verification gate with simulated native services (failure=%s)", async failure => {
  const root = mkdtempSync(join(tmpdir(), "zcode-acp-wire-"));
  const cli = join(root, "fixture.cjs");
  writeFileSync(cli, `
if(process.argv.includes('--version')){console.log('ZCode fixture 1.0.0');process.exit(0)}
const {createZCodeAcp}=require(${JSON.stringify(fileURLToPath(new URL("./zcode-acp.cjs", import.meta.url)))});
const write=m=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',...m})+'\\n');let listener;
const agent={onDynamicSessionRuntimePreferencesRequest:()=>()=>({dispose(){}}),respondSessionRuntimePreferences:async()=>{},
createSession:async()=>({session:{sessionId:'native-fixture'}}),onDynamicSessionEvent:()=>fn=>{listener=fn;return{dispose(){}}},setModel:async()=>{},stopSessionRuntime:async()=>{},
sendPrompt:async p=>{setTimeout(()=>{for(const [type,payload] of [['turn.started',{inputId:p.inputId}],
[${JSON.stringify(failure ? "turn.failed" : "turn.completed")},${JSON.stringify(failure ? { error: { type: "AUTH", message: "fixture subscription unavailable" } } : { response: "OK", resultType: "success" })}]])listener({type:'session.event',event:{sessionId:'native-fixture',turnId:'turn-fixture',type,payload}})},10);return{accepted:true}}};
const bridge=createZCodeAcp({get:({channelName})=>channelName==='zcode-agent'?agent:{getView:async()=>({providers:[{providerId:'fixture',models:[{modelId:'test-model'}]}]})}},write);
require('node:readline').createInterface({input:process.stdin}).on('line',async line=>{const m=JSON.parse(line);try{const result=await bridge.request(m.method,m.params);if(m.id!==undefined)write({id:m.id,result})}catch(e){if(m.id!==undefined)write({id:m.id,error:{code:-32000,message:e.message}})}});
`);
  const instance = await CustomAcpDriver.create({ instanceId: "zcode-wire", displayName: "ZCode fixture", enabled: true,
    environment: {}, config: { cli: `"${process.execPath}" "${cli}"`, fullAuto: false } });
  try {
    await instance.refreshModels!();
    const discovered = instance.models.options.find(model => model.id !== "agent-default");
    expect(discovered).toMatchObject({ id: expect.stringMatching(/^zcode-[a-f0-9]{64}$/), label: "test-model · fixture" });
    const result = await checkEngine(instance, { timeoutMs: 10000 });
    expect(result.ok).toBe(!failure);
    if (failure) expect(result).toMatchObject({ error: expect.stringContaining("fixture subscription unavailable") });
  } finally { await instance.dispose(); rmSync(root, { recursive: true, force: true, maxRetries: 5 }); }
}, 20000);
