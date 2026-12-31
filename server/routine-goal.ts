import { redactSecretsInText } from "../shared/redact.ts";
import type { RoutineGoalStatus, RoutineRun } from "./routines.ts";

/** A coordinator can end execution. Only the separate owner review can mark it successful. */
export function recordGoalOutcome(
  run: RoutineRun, outcome: RoutineGoalStatus, detail: string,
  events: { now(): number; wait(reason: string): void; fail(reason: string): void },
): "failed" | "updated" {
  const status = outcome === "completed" ? "pending-review" : outcome;
  const result = redactSecretsInText(detail).trim();
  run.goalStatus = status;
  if (status === "failed" || status === "blocked" || status === "limit-reached") {
    events.fail(result || (status === "limit-reached" ? "The room goal reached its turn limit" : "The room goal is blocked"));
    return "failed";
  }
  if (status === "needs-input" || status === "paused") {
    events.wait(result.slice(0, 500) || (status === "paused" ? "The room goal is paused" : "The team needs your input"));
  } else {
    run.status = status === "stopped" ? "cancelled" : "pending-review";
    run.attention = undefined;
    run.finishedAt = events.now();
    if (status !== "stopped") run.output = result.slice(0, 2_000) || undefined;
  }
  run.error = undefined;
  return "updated";
}
