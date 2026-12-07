import { Worker } from "node:worker_threads";
import { expect, it } from "vitest";
import { AiDiscoveryWorkers } from "./ai-discovery-worker.ts";

function factory(script: string) {
  return () => new Worker(`const {parentPort}=require('node:worker_threads');${script}`, {eval:true,execArgv:[]});
}
it("keeps the parent responsive while discovery blocks, forwarding progress and results", async () => {
  const runner=new AiDiscoveryWorkers(factory(`parentPort.postMessage({diagnostic:{source:'local-tools',state:'ok',elapsedMs:1}});Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,250);parentPort.postMessage({rows:[]});`));
  const events:unknown[]=[];
  const result=runner.scan({instances:{}},e=>events.push(e),new AbortController().signal);
  let tick=false;await new Promise(r=>setTimeout(()=>{tick=true;r(undefined);},20));
  expect(tick).toBe(true);expect(await result).toEqual([]);expect(events).toHaveLength(1);
});
it("cancels blocked scans without publishing late results and frees capacity after exit",async()=>{
  const runner=new AiDiscoveryWorkers(factory(`Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,10000);parentPort.postMessage({rows:[]});`));
  const one=new AbortController(),two=new AbortController();
  const a=expect(runner.scan({instances:{}},()=>{},one.signal)).rejects.toThrow("cancelled");
  const b=expect(runner.scan({instances:{}},()=>{},two.signal)).rejects.toThrow("cancelled");
  await expect(runner.scan({instances:{}},()=>{},new AbortController().signal)).rejects.toThrow("busy");
  one.abort();two.abort();await Promise.all([a,b]);
  await new Promise(r=>setTimeout(r,100));
  const three=new AbortController();const c=expect(runner.scan({instances:{}},()=>{},three.signal)).rejects.toThrow("cancelled");three.abort();await c;
});
it("times out blocked workers and redacts worker errors",async()=>{
  const stuck=new AiDiscoveryWorkers(factory(`Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,10000);`),100);
  await expect(stuck.scan({instances:{}},()=>{},new AbortController().signal)).rejects.toThrow("timed out");
  const failed=new AiDiscoveryWorkers(factory(`throw Error('secret-user-path');`));
  await expect(failed.scan({instances:{}},()=>{},new AbortController().signal)).rejects.toThrow("Scan worker failed / 扫描进程失败，请重试");
});
