import { parentPort, workerData } from "node:worker_threads";
import { discoverAi, includeProviderCandidates, type AdaptationProviderStatus } from "./ai-adaptation.ts";
import { verificationRuntime } from "./ai-verification-records.ts";
import type { DiscoveryRequest } from "./ai-discovery-worker.ts";

const { instances, folder, source, runtimeInstances } = workerData as DiscoveryRequest;
const statusReply=runtimeInstances?new Promise<AdaptationProviderStatus[]|undefined>(resolve=>parentPort!.once('message',reply=>resolve(reply.statuses))):Promise.resolve(undefined);
try {
  let rows = await discoverAi(instances, folder, diagnostic => parentPort!.postMessage({ diagnostic }), source);
  const statuses=await statusReply;
  if(statuses)rows=includeProviderCandidates(rows,instances,statuses,!folder);
  const cached=new Map<string,ReturnType<typeof verificationRuntime>>();
  for(const row of rows)if(row.instanceId&&runtimeInstances?.[row.instanceId]){
    const key=JSON.stringify(runtimeInstances[row.instanceId]);
    let runtime=cached.get(key);if(!runtime){runtime=verificationRuntime(runtimeInstances[row.instanceId]);cached.set(key,runtime);}row.runtime=runtime;
  }
  parentPort!.postMessage({ rows });
} catch {
  // Discovery may encounter private paths and credentials. Do not forward raw errors.
  parentPort!.postMessage({ failed: true });
}
