import { expect, it, vi, afterEach } from "vitest";
import { OpenAICompatDriver } from "./openai-compat.ts";
import type { RuntimeEvent } from "../contracts.ts";
afterEach(()=>vi.unstubAllGlobals());
it("allows LAN text chat with configured computer tools without mounting them", async()=>{
 const fetcher=vi.fn(async (url: string|URL)=> String(url).endsWith('/chat/completions')
   ? new Response('data: '+JSON.stringify({choices:[{delta:{content:'LAN text works'},finish_reason:null}]})+'\n\ndata: '+JSON.stringify({choices:[{delta:{},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}})
   : new Response('{}',{status:404}));
 vi.stubGlobal('fetch',fetcher);
 const instance=await OpenAICompatDriver.create({instanceId:'lan-test',displayName:'LAN',enabled:true,config:OpenAICompatDriver.decodeConfig({url:'http://192.168.1.10:8001/v1',apiKeyEnv:'LAN_TEST_KEY',model:'gemma-test'}),environment:{LAN_TEST_KEY:'not-required'}});
 const events:RuntimeEvent[]=[];instance.adapter.onEvent(e=>events.push(e));
 try {
  await instance.adapter.sendTurn({threadId:'lan-transport-test',text:'hello',integrations:{browser:{command:'must-not-be-started',args:[],env:{}}}});
  await vi.waitFor(()=>expect(events.some(e=>e.type==='turn.completed')).toBe(true),{timeout:10000});
  expect(events.find(e=>e.type==='turn.completed')).toMatchObject({ok:true});
  expect(events.some(e=>e.type==='runtime.notice' && e.text?.key==='chat.notice.textOnlyTransport')).toBe(true);
  expect(events.some(e=>e.type==='runtime.error')).toBe(false);
 } finally {await instance.dispose();}
},15000);
it.runIf(process.env.CUSTOMBOT_VERIFY_LAN === '1')('verifies the real LAN model through the application driver',async()=>{
 const url=process.env.CUSTOMBOT_LAN_URL, model=process.env.CUSTOMBOT_LAN_MODEL;
 if(!url || !model) throw new Error('Set CUSTOMBOT_LAN_URL and CUSTOMBOT_LAN_MODEL for a live check');
 const instance=await OpenAICompatDriver.create({instanceId:'lan-real-check',displayName:'LAN check',enabled:true,config:OpenAICompatDriver.decodeConfig({url,apiKeyEnv:'LAN_TEST_KEY',model}),environment:{LAN_TEST_KEY:process.env.LAN_TEST_KEY || 'not-required'}});
 const events:RuntimeEvent[]=[];instance.adapter.onEvent(e=>events.push(e));
 try {
  await instance.adapter.sendTurn({threadId:'isolated-lan-check',text:'只回复：局域网连接正常。不要调用工具。',integrations:{browser:{command:'must-not-be-started',args:[],env:{}}}});
  await vi.waitFor(()=>expect(events.some(e=>e.type==='turn.completed')).toBe(true),{timeout:45000});
  expect(events.find(e=>e.type==='turn.completed')).toMatchObject({ok:true});
  expect(events.some(e=>e.type==='runtime.error')).toBe(false);
  console.log('Real LAN driver completed:',JSON.stringify(events.filter(e=>e.type==='turn.completed')));
 } finally {await instance.dispose();}
},50000);
