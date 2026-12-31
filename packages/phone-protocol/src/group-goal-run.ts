import type { ServerTextParams } from "./server-text.ts";
/** Durable progress receipt for one goal-driven channel run. */
export type GroupGoalRunStatus =
  | "working"
  | "pending-review"
  | "completed"
  | "needs-input"
  | "blocked"
  | "limit-reached"
  /** The operator (or a guard) parked the run. */
  | "paused"
  | "stopped"
  | "failed";

export interface GroupGoalRunCardData {
  /** The coordinator report survives an owner decision. */
  reportedStatus?: "completed";
  review?: { by: "owner"; verdict: "passed" | "failed"; at: number; note?: string };
  responsibleName?: string;
  waitingFor?: string;
  evidence?: { failedToolCount?: number; tools: Array<{ messageId: string; name: string; ok?: boolean; input?: string; output?: string }>; files: Array<{ messageId: string; name: string }>; turns: Array<{ turnId: string; member: string; outcome?: string }>; truncated: boolean };
  runId: string;
  goal: string;
  status: GroupGoalRunStatus;
  coordinatorBotId: string;
  coordinatorName: string;
  turnCount: number;
  maxTurns: number;
  detail?: string;
  /** Fixed detail words, used only while they reconstruct the stored English. */
  detailCode?: string;
  detailParams?: ServerTextParams;
  startedAt: number;
  finishedAt?: number;
}
