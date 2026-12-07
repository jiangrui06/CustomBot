export interface AiScanDiagnostic {
  source: "windows" | "desktop" | "path" | "local-api" | "providers";
  state: "ok" | "partial" | "failed" | "unavailable";
  elapsedMs: number;
  locations?: string[];
}
export interface AiCandidate {
  verification?: Array<{ checkedAt: number; model: string; ok: boolean; reason?: import("./ai-ranking.ts").AiTestReason; state: "historical" | "changed" | "expired" | "unverified" }>;
  id: string;
  name: string;
  driver: string;
  location: string;
  source: "cli" | "desktop" | "configured" | "local-api" | "provider";
  setupInstanceId?: string;
  selectable: boolean;
  authenticated?: boolean;
  reason?: string;
  models?: string[];
  installsRuntime?: boolean;
  experimentalAdapter?: "zcode";
  desktopSetup?: { id: "workbuddy" | "trae"; executable: string; runtimePaths?: string[]; componentIssue?: "partial" | "ambiguous" | "packed" };
}
export interface AiManualInput {
  name: string;
  driver: string;
  cli?: string;
  environment?: Record<string, string>;
  url?: string;
  key?: string;
  model?: string;
}
