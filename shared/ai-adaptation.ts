export interface AiScanDiagnostic {
  source: "windows" | "desktop" | "path" | "local-api" | "providers";
  state: "ok" | "partial" | "failed" | "unavailable";
  elapsedMs: number;
  locations?: string[];
}
export type AiVerificationState = "historical" | "changed" | "expired" | "unverified";
/** One stored check. Records arrive newest first (see AiVerificationRecords.view). */
export interface AiVerificationRecord {
  checkedAt: number;
  model: string;
  ok: boolean;
  reason?: import("./ai-ranking.ts").AiTestReason;
  state: AiVerificationState;
}
/**
 * The newest record alone decides. An older success never overrides a newer
 * failure, and a record written for another configuration revision is not current.
 */
export type VerificationVerdict =
  | { status: "verified" }
  | { status: "stale" }
  | { status: "failed" | "failed-auth"; reason?: import("./ai-ranking.ts").AiTestReason }
  | { status: "unverified"; reason?: import("./ai-ranking.ts").AiTestReason };
export function verificationVerdict(records?: readonly AiVerificationRecord[]): VerificationVerdict | null {
  const newest = records?.[0];
  if (!newest) return null;
  const reason = newest.reason ? { reason: newest.reason } : {};
  if (newest.state === "changed" || newest.state === "unverified") return { status: "unverified", ...reason };
  if (!newest.ok) return { status: newest.reason === "signed_out" ? "failed-auth" : "failed", ...reason };
  if (newest.state === "expired") return { status: "stale" };
  return { status: "verified" };
}
export interface AiCandidate {
  verification?: AiVerificationRecord[];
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
