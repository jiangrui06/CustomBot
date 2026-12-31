import { routineLineText } from "@/lib/activity-text";
import { useEffect, useState } from "react";
import { readSharedSessionState } from "@/lib/shared-session";
import {
  CheckCircle2,
  CircleAlert,
  Hand,
  Loader2,
  Square,
  XCircle,
} from "lucide-react";

import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { api, useStore, type Message } from "@/state/store";
import type { GroupGoalRunCardData } from "../../shared/group-goal-run";
import { GoalSource } from "./GoalSource";
import type { LocaleKey } from "@/locales";

const DETAIL_LIMIT = 280;
const OUTCOMES: Record<string,LocaleKey> = {settled:"goalOutcome.settled",provider_failed:"goalOutcome.failed",dispatch_failed:"goalOutcome.failed",failed:"goalOutcome.failed",spend_capped:"goalOutcome.limited",stalled:"goalOutcome.blocked",timed_out:"goalOutcome.timedOut",cancelled:"goalOutcome.cancelled",busy:"goalOutcome.waiting",parked:"goalOutcome.paused",unavailable:"goalOutcome.unavailable"};

const COPY = {
  working: { label: "routines.goal.working", tone: "text-accent", border: "border-accent/30" },
  completed: { label: "custombot.goalReviewPassed", tone: "text-success", border: "border-success/30" },
  "pending-review": { label: "routines.goal.pending-review", tone: "text-warning", border: "border-warning/35" },
  "needs-input": { label: "routines.goal.needs-input", tone: "text-warning", border: "border-warning/35" },
  blocked: { label: "routines.goal.blocked", tone: "text-warning", border: "border-warning/35" },
  "limit-reached": { label: "routines.goal.limit-reached", tone: "text-warning", border: "border-warning/35" },
  paused: { label: "routines.goal.paused", tone: "text-warning", border: "border-warning/35" },
  stopped: { label: "routines.goal.stopped", tone: "text-ink-secondary", border: "border-hairline/45" },
  failed: { label: "routines.goal.failed", tone: "text-danger", border: "border-danger/35" },
} satisfies Record<
  GroupGoalRunCardData["status"],
  { label: LocaleKey; tone: string; border: string }
>;

function compact(value: string | undefined, limit: number): string {
  const clean = value?.replace(/\s+/g, " ").trim() ?? "";
  return clean.length > limit ? `${clean.slice(0, limit - 1).trimEnd()}…` : clean;
}

function StatusIcon({ status }: { status: GroupGoalRunCardData["status"] }) {
  const className = "size-4 shrink-0";
  switch (status) {
    case "working":
      return <Loader2 aria-hidden="true" className={cn(className, "animate-spin text-accent")} />;
    case "completed":
      return <CheckCircle2 aria-hidden="true" className={cn(className, "text-success")} />;
    case "needs-input":
      return <Hand aria-hidden="true" className={cn(className, "text-warning")} />;
    case "pending-review":
    case "blocked":
    case "limit-reached":
    case "paused":
      return <CircleAlert aria-hidden="true" className={cn(className, "text-warning")} />;
    case "stopped":
      return <Square aria-hidden="true" className={cn(className, "text-ink-secondary")} />;
    case "failed":
      return <XCircle aria-hidden="true" className={cn(className, "text-danger")} />;
  }
}

function OwnerReview({ message, threadId }: { message: Message; threadId: string }) {
  const { dispatch } = useStore();
  const [owner, setOwner] = useState(false);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    if (!window.ogb?.remoteClient?.active) void readSharedSessionState().then(session => {
      if (active) setOwner(session.kind === "loopback" && session.trust !== "service");
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  if (!owner) return null;
  async function submit(verdict: "passed" | "failed") {
    if (saving) return;
    setSaving(true);
    setError(false);
    try {
      const { goalRun } = await api<{ goalRun: GroupGoalRunCardData }>(
        `/api/threads/${encodeURIComponent(threadId)}/goals/${encodeURIComponent(message.id)}/review`,
        { method: "POST", body: JSON.stringify({ runId: message.goalRun!.runId, verdict, note: note.trim() }) },
      );
      dispatch({ type: "messagePatched", threadId, message: { ...message, goalRun } });
    } catch {
      setError(true);
    } finally { setSaving(false); }
  }
  return <details className="mt-3 text-sm" data-goal-review>
    <summary className="cursor-pointer font-medium text-accent">{t("custombot.goalReview")}</summary>
    <p className="my-2 text-xs text-ink-secondary">{t("custombot.goalReviewCheck")}</p>
    <label className="block text-xs">{t("custombot.goalReviewNote")}
      <textarea className="mt-1 w-full rounded-md border border-hairline bg-inset p-2 text-sm" maxLength={500}
        disabled={saving} value={note} onChange={event => setNote(event.target.value)} />
    </label>
    <div className="mt-2 flex flex-wrap gap-3">
      <button type="button" className="rounded-lg border border-hairline px-3 py-1.5" disabled={saving}
        onClick={() => void submit("failed")}>{t("custombot.goalReviewReject")}</button>
      <button type="button" className="rounded-lg bg-accent px-3 py-1.5 text-accent-ink" disabled={saving}
        onClick={() => void submit("passed")}>{t("custombot.goalReviewApprove")}</button>
    </div>
    {saving && <p role="status">{t("custombot.goalReviewSaving")}</p>}
    {error && <p role="alert" className="text-danger">{t("custombot.goalReviewError")}</p>}
  </details>;
}

/** `solo` is a one-on-one chat's run, where the bot works alone; `onStop` ends a working run from the card. */
export function GoalRunCard({ message, threadId, solo = false, onStop, onEvidence }: { message: Message; threadId?: string; solo?: boolean; onStop?: () => void; onEvidence?: (messageId:string)=>void }) {
  const run = message.goalRun;
  if (!run) {
    const fallback = compact(message.text, DETAIL_LIMIT);
    return fallback ? (
      <div className="w-fit max-w-[min(var(--chat-bubble-max),var(--chat-card-pct))] rounded-2xl bg-card px-4 py-2.5 text-[14px] leading-relaxed text-ink">
        {fallback}
      </div>
    ) : null;
  }

  const failedTools = run.evidence?.failedToolCount ?? run.evidence?.tools.filter(tool => tool.ok === false).length ?? 0;
  const reportedOnly = run.status === "completed" && !run.review;
  const copy = reportedOnly ? { ...COPY["pending-review"], label: "custombot.goalReported" as const }
    : run.review?.verdict === "failed" ? { ...COPY.failed, label: "custombot.goalReviewFailed" as const } : COPY[run.status];
  const goal = compact(run.goal, 180);
  const detail = compact(routineLineText(run.detailCode, run.detail ?? "", run.detailParams), DETAIL_LIMIT);
  const turns = run.status === "working"
    ? t("routines.goal.turnOf", { turn: Math.min(run.turnCount + 1, run.maxTurns), max: run.maxTurns })
    : run.turnCount === 1 ? t("routines.goal.turnsOne") : t("routines.goal.turnsMany", { count: run.turnCount });

  return (
    <section data-custombot-goal data-goal-status={reportedOnly ? "reported" : run.status}
      aria-label={t("routines.goal.runLabel", { status: t(copy.label) })}
      className={cn("w-full max-w-[680px] rounded-2xl border bg-card px-3.5 py-3 shadow-sm", copy.border)}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-inset">
          <StatusIcon status={reportedOnly ? "pending-review" : run.status} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h3 className="truncate text-[14px] font-semibold text-ink">{goal || t("routines.goal.groupGoal")}</h3>
            <span aria-live="polite" className={cn("text-[12px] font-medium", copy.tone)}>
              {t(copy.label)}
            </span>
          </div>
          {detail && <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-secondary">{detail}</p>}
          {(reportedOnly || run.status === "pending-review") && <p className="mt-1 text-[12px] text-ink-secondary">{t("custombot.goalEvidence")}</p>}
          {run.review && <p className="mt-1 whitespace-pre-wrap break-words text-xs">{t("custombot.goalReviewTime", { time: new Date(run.review.at).toLocaleString() })}{run.review.note && <><br />{run.review.note}</>}</p>}
          {run.status === "pending-review" && !run.evidence?.tools.length && !run.evidence?.files.length &&
            <p className="mt-1 text-xs text-warning">{t("custombot.goalReviewMissing")}</p>}
          {run.status === "pending-review" && failedTools > 0 &&
            <p className="mt-1 text-xs text-warning">{t("custombot.goalReviewFailures", { count: run.evidence?.truncated && run.evidence.failedToolCount === undefined ? `${failedTools}+` : String(failedTools) })}</p>}
          {run.responsibleName && <p className="text-xs">{t("custombot.goalResponsible",{name:run.responsibleName})}</p>}
          {run.waitingFor && <p className="text-xs">{t("custombot.goalWaiting",{name:run.waitingFor})}</p>}
          {run.evidence && <details className="mt-2 text-xs" data-goal-evidence><summary>{t("custombot.goalReceipts")}</summary><p>{t("custombot.goalReceiptScope")}</p>
            {run.evidence.turns.map(turn=><p className="break-all" key={turn.turnId}>{turn.member} · {turn.outcome ? t(OUTCOMES[turn.outcome] ?? "goalOutcome.unknown") : t(run.status === "working" ? "routines.goal.working" : "goalOutcome.unknown")} · {t("custombot.goalTurnId")} <code>{turn.turnId}</code></p>)}
            {run.evidence.files.map((file,index)=><div key={`${file.messageId}-${index}`}>{t("custombot.goalAttachment")} · {file.name} {threadId && onEvidence && <GoalSource threadId={threadId} messageId={file.messageId} jump={onEvidence} />}</div>)}
            {run.evidence.tools.map(tool=><details key={tool.messageId}><summary>{tool.name} · {t(tool.ok===true?"custombot.goalToolPassed":tool.ok===false?"custombot.goalToolFailed":"custombot.goalToolUnknown")}</summary>
              {tool.input && <pre className="max-h-32 overflow-auto whitespace-pre-wrap">{tool.input}</pre>}
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{tool.output}</pre>
              {threadId && onEvidence && <GoalSource key={tool.messageId} threadId={threadId} messageId={tool.messageId} jump={onEvidence} />}
            </details>)}
            {run.evidence.truncated && <p>{t("custombot.goalMoreEvidence")}</p>}
          </details>}
          {threadId && run.status === "pending-review" && run.reportedStatus === "completed" &&
            <OwnerReview key={run.runId} message={message} threadId={threadId} />}
          <p className="mt-1 text-[12px] text-ink-tertiary">
            {solo ? `${run.coordinatorName} · ${turns}` : t("routines.goal.coordinating", { name: run.coordinatorName, turns })}
          </p>
        </div>
        {onStop && run.status === "working" && (
          <button
            type="button"
            onClick={onStop}
            className="shrink-0 rounded-lg border border-hairline/50 px-2.5 py-1 text-[12px] font-medium text-ink-secondary hover:bg-raised hover:text-ink"
          >
            {t("chat.stop")}
          </button>
        )}
      </div>
    </section>
  );
}

export function GoalRunRow({ botId, threadId, message }: { botId: string; threadId?: string; message: Message }) {
  const { dispatch } = useStore();
  return (
    <div className="flex justify-start">
      <GoalRunCard message={message} threadId={threadId} solo onStop={() => dispatch({ type: "interrupt", botId, threadId })}
        onEvidence={threadId ? messageId => dispatch({ type: "focusMessage", threadId, messageId }) : undefined} />
    </div>
  );
}
