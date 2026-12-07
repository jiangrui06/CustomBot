import { existsSync } from "node:fs";
import { Worker } from "node:worker_threads";
import type { discoverAi, DiscoveredAi, AdaptationProviderStatus } from "./ai-adaptation.ts";
import type { AiScanDiagnostic } from "../shared/ai-adaptation.ts";

export type DiscoveryRequest = { instances: Parameters<typeof discoverAi>[0]; runtimeInstances?:Parameters<typeof discoverAi>[0]; folder?: string; source?: "local-tools" | "local-api" };
export class DiscoveryUnavailable extends Error { readonly status = 503; }

/** Bound active workers, including workers still terminating after cancellation. */
export class AiDiscoveryWorkers {
  private readonly active = new Set<Worker>();
  private readonly create: (data:DiscoveryRequest)=>Worker;
  private readonly timeoutMs:number;
  constructor(create = (data: DiscoveryRequest) => {
    const source = new URL("./ai-discovery.worker.ts", import.meta.url);
    return new Worker(existsSync(source) ? source : new URL("./ai-discovery.worker.js", import.meta.url), { workerData: data, execArgv: [] });
  }, timeoutMs = 18000) { this.create=create; this.timeoutMs=timeoutMs; }

  scan(data: DiscoveryRequest, report: (event: AiScanDiagnostic) => void, signal: AbortSignal, statuses?:Promise<AdaptationProviderStatus[]|undefined>): Promise<DiscoveredAi[]> {
    if (signal.aborted) return Promise.reject(new DiscoveryUnavailable("Scan cancelled / 扫描已取消"));
    if (this.active.size >= 2) return Promise.reject(new DiscoveryUnavailable("Scanning is busy. Retry shortly / 扫描正在结束，请稍后重试"));
    return new Promise((resolve, reject) => {
      const worker = this.create(data);
      this.active.add(worker);
      let settled = false;
      const finish = (error?: Error, rows?: DiscoveredAi[]) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
        // Never publish a cancelled or incomplete inventory as an empty success.
        if (error) reject(error); else resolve(rows ?? []);
        void worker.terminate().catch(() => {});
      };
      const abort = () => finish(new DiscoveryUnavailable("Scan cancelled / 扫描已取消"));
      const timer = setTimeout(() => finish(new DiscoveryUnavailable("Scan timed out. Retry or select a smaller installation directory / 扫描超时，请重试或选择较小的安装目录")), this.timeoutMs);
      signal.addEventListener("abort", abort, { once: true });
      worker.on("message", (reply: { diagnostic?: AiScanDiagnostic; rows?: DiscoveredAi[]; failed?: boolean }) => {
        if (settled) return;
        if (reply.diagnostic) report(reply.diagnostic);
        else if (reply.failed) finish(new DiscoveryUnavailable("Scan failed. Retry or select an installation directory / 扫描失败，请重试或选择安装目录"));
        else if (reply.rows) finish(undefined, reply.rows);
      });
      worker.on("error", () => finish(new DiscoveryUnavailable("Scan worker failed / 扫描进程失败，请重试")));
      worker.on("exit", () => { this.active.delete(worker); finish(new DiscoveryUnavailable("Scan interrupted / 扫描已中断，请重试")); });
      if(data.runtimeInstances)void (statuses??Promise.resolve(undefined)).then(statuses=>{if(!settled)worker.postMessage({statuses});}).catch(()=>finish(new DiscoveryUnavailable("Provider status unavailable / 提供方状态不可用")));
    });
  }
}

export const aiDiscoveryWorkers = new AiDiscoveryWorkers();
