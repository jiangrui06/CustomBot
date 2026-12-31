import { TurnNotStartedError, type SendTurnInput, type TurnStartResult } from "../contracts.ts";
import { outOfProcesses } from "../process-shortage.ts";
import { claimProjectFolder } from "../project-folder-lease.ts";
import type { ProjectLeaseStore } from "../project-lease-store.ts";
import type { TurnOwner, TurnResources } from "../turn-resources.ts";

export interface ProjectTurnsDeps {
  leases: ProjectLeaseStore;
  resources: TurnResources;
  profile: string;
  owner(threadId: string): TurnOwner | undefined;
  waiting(threadId: string, reason: string): void;
}

/** One lifecycle for direct turns and room members. Keep the shared queue and durable arbitration
 * in TurnResources and ProjectLeaseStore. The host alone knows when a provider can have acted. */
export function createProjectTurns({ leases, resources, profile, owner, waiting }: ProjectTurnsDeps) {
  // Key by the exact attempt, not the thread: Stop, handoff and a later retry can overlap.
  const preparing = new WeakSet<TurnOwner>();

  function claim(attempt: TurnOwner, folder: string | undefined, active: () => boolean) {
    preparing.add(attempt);
    return claimProjectFolder(resources, attempt, folder, () => preparing.has(attempt) && active(),
      reason => waiting(attempt.threadId, reason ?? "等待其他成员完成当前项目文件操作"));
  }

  /** Build the entire input before crossing this boundary. An adapter can finish synchronously
   * inside send, so mark submission before calling it, never after awaiting it. */
  function dispatch(attempt: TurnOwner, input: SendTurnInput, send: (input: SendTurnInput) => Promise<TurnStartResult>) {
    if (!preparing.delete(attempt)) return Promise.reject(new Error("项目任务已停止，未开始文件操作"));
    try { return send(input); }
    catch (error) { return Promise.reject(error); }
  }

  function started(threadId: string, turnId: string | undefined) {
    const attempt = owner(threadId);
    if (attempt && turnId) leases.bindTurn(attempt, profile, turnId);
  }

  /** Run before Stop quarantine. Only a terminal event matching the bound turn can clear it. */
  function completed(threadId: string, turnId: string | undefined) {
    leases.settleTurn(owner(threadId), turnId);
  }

  /** Some providers omit turn.started. Accept their terminal ID only after the normal event filters. */
  function acceptedCompletion(threadId: string, turnId: string | undefined) {
    const attempt = owner(threadId);
    if (attempt && !attempt.projectTurnId && turnId) attempt.projectSettled = true;
  }

  function failed(attempt: TurnOwner, error: unknown, current?: () => boolean) {
    // Only the driver can prove a task was never submitted; an error string is not that proof.
    if (!(error instanceof TurnNotStartedError)) return { claimed: false, mayRecover: false };
    // A newer message or Stop vetoes replay, but must not strand this generation's folder.
    attempt.projectSettled = true;
    const claimed = current?.() === true;
    return { claimed, mayRecover: claimed && !outOfProcesses(error.message) };
  }

  function release(attempt: TurnOwner) {
    // Includes early returns, cancellation and exceptions while constructing the input.
    // Once submitted, Stop or losing the process alone cannot prove a safe release.
    if (preparing.delete(attempt) && !attempt.projectTurnId) attempt.projectSettled = true;
    resources.release(attempt);
  }

  function reconcile(messages: Parameters<ProjectLeaseStore["reconcile"]>[1]) {
    leases.reconcile(profile, messages);
  }

  return { claim, dispatch, started, completed, acceptedCompletion, failed, release, reconcile };
}
