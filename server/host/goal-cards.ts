import type { ServerText } from "../../shared/server-text.ts";
import { fittedLine } from "../routine-lines.ts";
// The goal run card: one receipt per run in the conversation it runs in, a room's or a one-on-one chat's.
import type { GroupGoalRunCardData, GroupGoalRunStatus } from "../../shared/group-goal-run.ts";
import { redactSecretsInText } from "../../shared/redact.ts";
import { GROUP_GOAL_MAX_TURNS } from "../group-goal-run.ts";
import { buildNotification, type Notification } from "../notify.ts";
import type { RoutineManager, RoutineRun } from "../routines.ts";
import type { BotRecord, Message, Store } from "../store.ts";
import { conversationLanguage, serverLine, type ServerLineKey } from "../server-lines.ts";
import { goalRunEvidence } from "../goal-run-evidence.ts";

export interface LiveGoalRun {
  responsibleName?: string;
  waitingFor?: string;
  evidenceTurns?: NonNullable<GroupGoalRunCardData["evidence"]>["turns"];
  runId: string;
  cardMessageId: string;
  goal: string;
  coordinatorBotId: string;
  coordinatorName: string;
  turnCount: number;
  maxTurns: number;
  startedAt: number;
  finished: boolean;
}

export interface GoalCardDeps {
  store: Pick<Store, "appendMessage" | "bot" | "messagesFor" | "patchMessage">;
  routines(): Pick<RoutineManager, "finishGoalRun" | "reviewGoalRun"> | null;
  notify(notification: Notification | null): void;
  routineSourceOwner(run: RoutineRun): { bot: BotRecord } | null;
  routineSourceThread(run: RoutineRun): string | null;
}

function detailFields(detail: string, text?: ServerText) {
  const { text: safe, codes } = fittedLine("attention", detail, text);
  return { detail: safe, detailCode: codes.attentionCode, detailParams: codes.attentionParams };
}

/** A goal card's text for clients that show no cards, by how the goal stands. */
const GOAL_STATE: Record<GroupGoalRunStatus, ServerLineKey> = {
  working: "server.teammates.goal.working",
  "pending-review": "server.teammates.goal.pendingReview",
  completed: "server.teammates.goal.completed",
  "needs-input": "server.teammates.goal.needsInput",
  blocked: "server.teammates.goal.blocked",
  "limit-reached": "server.teammates.goal.limitReached",
  paused: "server.teammates.goal.paused",
  stopped: "server.teammates.goal.stopped",
  failed: "server.teammates.goal.failed",
};

/** Reconcile receipts from the two durable stores. Never dispatch work during recovery. */
export function recoverGoalCards(
  store: Pick<Store, "reconcileInterruptedGroupGoals" | "messagesFor">,
  routines: Pick<RoutineManager, "listRuns" | "reviewGoalRun">,
) {
  const runs = new Map(routines.listRuns().filter(run => run.target === "room-goal").map(run => [run.id, run]));
  // An owner decision can have reached the message database just before a crash.
  for (const run of runs.values()) {
    if (run.status !== "pending-review" || !run.threadId) continue;
    const receipt = store.messagesFor(run.threadId).find(m => m.kind === "goal.run" && m.goalRun?.runId === run.id)?.goalRun;
    if (receipt?.review?.by === "owner") {
      routines.reviewGoalRun(run.id, run.threadId, receipt.review.verdict, receipt.review.note ?? "");
    }
  }
  const now = Date.now();
  return store.reconcileInterruptedGroupGoals((runId, threadId) => {
    const run = runs.get(runId);
    const language = conversationLanguage(threadId);
    const interrupted = serverLine(language, "server.teammates.goal.interrupted");
    if (!run || run.threadId !== threadId) return { status: "failed", detail: interrupted, finishedAt: now };
    const status = run.goalStatus ?? (run.status === "completed" ? "completed" :
      run.status === "pending-review" ? "pending-review" : run.status === "cancelled" ? "stopped" : "failed");
    const detail = run.output ?? run.error ?? (status === "completed"
      ? "The scheduled team goal completed before OpenMausBot restarted."
      : status === "stopped" ? "The scheduled team goal was stopped." : status === "pending-review"
        ? serverLine(language, "server.teammates.goal.pendingReview", { detail: "" }).trim() : interrupted);
    return { status, detail, finishedAt: run.finishedAt ?? now };
  });
}

export function createGoalCards(deps: GoalCardDeps) {
  const { store } = deps;
  const pendingEvidence = new Map<string, ReturnType<typeof setTimeout>>();
  function observeEvidence(threadId: string, run: LiveGoalRun | undefined, message: Message) {
    if (!run || run.finished || message.role !== "bot" || (!message.tool && !message.attachments?.length) || !run.evidenceTurns?.some(turn => turn.turnId === (message.turnId ?? message.sentInTurn))) return;
    if (pendingEvidence.has(run.runId)) return;
    const timer = setTimeout(() => {
      pendingEvidence.delete(run.runId);
      if (run.finished) return;
      const current = store.messagesFor(threadId).find(row => row.id === run.cardMessageId)?.goalRun;
      if (!current) return;
      const evidence = goalRunEvidence(store.messagesFor(threadId), run.evidenceTurns ?? []);
      if (JSON.stringify(current.evidence) !== JSON.stringify(evidence)) store.patchMessage(threadId, run.cardMessageId, {goalRun:{...current,evidence}});
    }, 250);
    timer.unref(); pendingEvidence.set(run.runId, timer);
  }

  function start(threadId: string, coordinator: Pick<BotRecord, "id" | "name" | "color">, goal: string, runId: string): LiveGoalRun {
    const startedAt = Date.now(), language = conversationLanguage(threadId);
    const detail = serverLine(language, "server.teammates.goalCoordinating", { bot: coordinator.name });
    const card = store.appendMessage(threadId, {
      role: "bot",
      kind: "goal.run",
      text: serverLine(language, "server.teammates.goal.working", { detail }),
      from: { botId: coordinator.id, name: coordinator.name, color: coordinator.color },
      goalRun: {
        runId,
        goal,
        status: "working",
        coordinatorBotId: coordinator.id,
        coordinatorName: coordinator.name,
        turnCount: 0,
        maxTurns: GROUP_GOAL_MAX_TURNS,
        detail,
        startedAt,
      },
    });
    return {
      runId,
      cardMessageId: card.id,
      goal,
      coordinatorBotId: coordinator.id,
      coordinatorName: coordinator.name,
      turnCount: 0,
      maxTurns: GROUP_GOAL_MAX_TURNS,
      startedAt,
      finished: false,
    };
  }

  /** `stillHere` is false once the conversation is gone: the routine still settles, the card is not touched. */
  function finish(
    threadId: string,
    run: LiveGoalRun | undefined,
    outcome: Exclude<GroupGoalRunStatus, "working">,
    detail: string,
    stillHere: () => boolean,
    text?: ServerText,
  ): void {
    if (!run || run.finished) return;
    // The envelope ends execution. Only a separate owner action can accept a delivery.
    const status = outcome === "completed" ? "pending-review" : outcome;
    run.finished = true;
    clearTimeout(pendingEvidence.get(run.runId)); pendingEvidence.delete(run.runId);
    const finishedAt = Date.now();
    const safeDetail = redactSecretsInText(detail.trim()).slice(0, 500);
    const card: GroupGoalRunCardData = {
      ...(status === "pending-review" ? { reportedStatus: "completed" as const } : {}),
      responsibleName:run.responsibleName, waitingFor:undefined,
      evidence:goalRunEvidence(store.messagesFor(threadId),run.evidenceTurns ?? []),
      runId: run.runId,
      goal: redactSecretsInText(run.goal),
      status,
      coordinatorBotId: run.coordinatorBotId,
      coordinatorName: redactSecretsInText(run.coordinatorName),
      turnCount: run.turnCount,
      maxTurns: run.maxTurns,
      ...detailFields(safeDetail, text),
      startedAt: run.startedAt,
      finishedAt,
    };
    const routineRun = deps.routines()?.finishGoalRun(run.runId, status, safeDetail);
    // A scheduled team goal that stops to ask must never be filed as a quiet completion.
    if (routineRun?.status === "waiting") {
      const coordinator = store.bot(routineRun.botId);
      if (coordinator) {
        const notificationBot = deps.routineSourceOwner(routineRun)?.bot ?? coordinator;
        deps.notify(buildNotification(
          "question",
          notificationBot,
          deps.routineSourceThread(routineRun) ?? routineRun.threadId ?? threadId,
          safeDetail || `${routineRun.routineName} needs your input`,
          { avatarUrl: notificationBot.avatarUrl },
        ));
      }
    }
    if (!stillHere()) return;
    store.patchMessage(threadId, run.cardMessageId, {
      text: serverLine(conversationLanguage(threadId), GOAL_STATE[status] ?? "server.teammates.goal.failed", { detail: card.detail || card.goal }),
      goalRun: card,
    });
  }

  function progress(threadId: string, run: LiveGoalRun | undefined, detail: string, text?: ServerText): void {
    if (!run || run.finished) return;
    const safeDetail = redactSecretsInText(detail.trim()).slice(0, 500);
    const current = store.messagesFor(threadId).find((message: Message) => message.id === run.cardMessageId);
    const fields = detailFields(safeDetail, text);
    const evidence = goalRunEvidence(store.messagesFor(threadId), run.evidenceTurns ?? []);
    if (current?.goalRun?.status === "working" && current.goalRun.responsibleName===run.responsibleName && current.goalRun.waitingFor===run.waitingFor && JSON.stringify(current.goalRun.evidence)===JSON.stringify(evidence) && current.goalRun.detail === safeDetail && current.goalRun.detailCode === fields.detailCode
      && JSON.stringify(current.goalRun.detailParams) === JSON.stringify(fields.detailParams)) return;
    store.patchMessage(threadId, run.cardMessageId, {
      text: serverLine(conversationLanguage(threadId), "server.teammates.goal.working", { detail: safeDetail || redactSecretsInText(run.goal) }),
      goalRun: {
        responsibleName:run.responsibleName, waitingFor:run.waitingFor,
        evidence,
        runId: run.runId,
        goal: redactSecretsInText(run.goal),
        status: "working",
        coordinatorBotId: run.coordinatorBotId,
        coordinatorName: redactSecretsInText(run.coordinatorName),
        turnCount: run.turnCount,
        maxTurns: run.maxTurns,
        ...fields,
        startedAt: run.startedAt,
      },
    });
  }

  /** Synchronous compare-and-set on the exact receipt. Repeated requests cannot reverse a decision. */
  function review(threadId: string, messageId: string, runId: string, verdict: "passed" | "failed", reason?: string) {
    const row = store.messagesFor(threadId).find(message => message.id === messageId && message.kind === "goal.run");
    const card = row?.goalRun;
    if (!card || card.runId !== runId) return null;
    const note = redactSecretsInText(reason?.trim() || "").slice(0, 500);
    if (card.review) {
      if (card.review.verdict !== verdict || (card.review.note ?? "") !== note) return null;
      deps.routines()?.reviewGoalRun(runId, threadId, verdict, note);
      return card;
    }
    if (card.status !== "pending-review" || card.reportedStatus !== "completed" || !card.finishedAt) return null;
    const reviewed: GroupGoalRunCardData = {
      ...card, status: verdict === "passed" ? "completed" : "failed",
      review: { by: "owner", verdict, at: Date.now(), ...(note ? { note } : {}) },
    };
    const language = conversationLanguage(threadId);
    store.patchMessage(threadId, messageId, {
      goalRun: reviewed,
      text: serverLine(language, verdict === "passed" ? "server.teammates.goal.accepted" : "server.teammates.goal.rejected",
        { detail: note || card.detail || card.goal }),
    });
    deps.routines()?.reviewGoalRun(runId, threadId, verdict, note);
    return reviewed;
  }

  return { start, finish, progress, observeEvidence, review };
}

export type GoalCards = ReturnType<typeof createGoalCards>;
