import { describe, expect, it, vi } from "vitest";
import type { Message, Store } from "../store.ts";
import type { RoutineRun } from "../routines.ts";
import { recoverGoalCards } from "./goal-cards.ts";

describe("recoverGoalCards", () => {
  it("reconciles a saved owner review and never promotes a report from another thread", () => {
    const run = { id: "task", threadId: "chat", target: "room-goal", status: "pending-review",
      goalStatus: "pending-review", output: "Tests claimed", finishedAt: 80 } as RoutineRun;
    const reviewGoalRun = vi.fn();
    const store = {
      messagesFor: () => [{ kind: "goal.run", goalRun: { runId: "task",
        review: { by: "owner", verdict: "failed", note: "Test failed" } } }] as Message[],
      reconcileInterruptedGroupGoals: (resolve: Parameters<Store["reconcileInterruptedGroupGoals"]>[0]) => {
        expect(resolve?.("task", "chat")).toEqual({ status: "pending-review", detail: "Tests claimed", finishedAt: 80 });
        expect(resolve?.("task", "other")?.status).toBe("failed");
        expect(resolve?.("missing", "chat")?.detail).toContain("Check existing files");
        return 1;
      },
    };
    expect(recoverGoalCards(store, { listRuns: () => [run], reviewGoalRun })).toBe(1);
    expect(reviewGoalRun).toHaveBeenCalledExactlyOnceWith("task", "chat", "failed", "Test failed");
  });
});
