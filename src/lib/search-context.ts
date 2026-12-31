import type { Action, AppState, Message } from "@/state/store";
import { api, ApiError } from "@/state/api";
import { visibleMessages } from "@/state/snapshot-navigation";
import { openBotThread } from "@/state/thread-navigation";
import { t } from "./i18n";
import type { SearchHit } from "./search-hit";

type SearchState = Pick<AppState, "bots" | "groups" | "forkPanel">;
type Target = Pick<SearchHit, "threadId" | "botId" | "groupId" | "messageId">;
type Dispatch = (action: Action) => void;
export type SearchWindow = {
  messages: Message[];
  activeLeafId: string | null;
  onActivePath: boolean;
  branchLeafId: string | null;
  hasMore?: boolean;
  hasMoreAfter?: boolean;
};
const CONTEXT = 41;
const missing = () => new Error(t("chat.find.unavailable"));

type HeldTranscript = { messages: Message[]; activeLeafId?: string | null; hasMore?: boolean; loading?: boolean };

function currentThread(hit: Target, state: SearchState, fork: boolean): HeldTranscript | undefined {
  if (fork) {
    const panel = state.forkPanel;
    if (panel?.threadId !== hit.threadId || panel.ownerId !== (hit.botId ?? hit.groupId)) throw missing();
    return panel;
  }
  const owner = hit.botId ? state.bots.find(bot => bot.id === hit.botId)
    : state.groups.find(group => group.id === hit.groupId);
  if (!owner) throw missing();
  return owner.threadId === hit.threadId ? owner : undefined;
}

/** Never splice a discontinuous historical window into the live, paginated transcript. */
async function fetchWindow(threadId: string, id: string, signal: AbortSignal): Promise<SearchWindow> {
  const page = await api<SearchWindow>(
    `/api/threads/${encodeURIComponent(threadId)}/messages?around=${encodeURIComponent(id)}&limit=${CONTEXT}&branch=target`, { signal },
  );
  signal.throwIfAborted();
  if (typeof page.onActivePath !== "boolean" || !page.messages?.some(row => row.id === id)) throw missing();
  return page;
}

export async function readSearchContext(hit: SearchHit, state: SearchState, fork: boolean, signal: AbortSignal): Promise<SearchWindow> {
  signal.throwIfAborted();
  const owner = currentThread(hit, state, fork);
  // A complete, already held branch needs no network round trip.
  if (hit.onActivePath && owner && !owner.loading && !owner.hasMore &&
      owner.messages.length && owner.messages.length <= 200 && (!hit.botId || (owner.activeLeafId && owner.messages.some(m => m.id === owner.activeLeafId)))) {
    const messages = hit.botId ? visibleMessages(owner) : owner.messages;
    const at = messages.findIndex(row => row.id === hit.messageId);
    if (at >= 0) {
      const start = Math.max(0, Math.min(at - Math.floor(CONTEXT / 2), messages.length - CONTEXT));
      return {
        messages: messages.slice(start, start + CONTEXT), onActivePath: true,
        activeLeafId: owner.activeLeafId ?? null, branchLeafId: owner.activeLeafId ?? null,
        hasMore: start > 0, hasMoreAfter: start + CONTEXT < messages.length,
      };
    }
  }
  return fetchWindow(hit.threadId, hit.messageId, signal);
}

/** Only a user action in the preview may select a different task. Keep the normal bounded switch. */
export function openSearchConversation(hit: SearchHit, state: SearchState, dispatch: Dispatch, threadsShown: boolean) {
  const owner = currentThread(hit, state, false);
  if (owner) dispatch({ type: "select", id: (hit.botId ?? hit.groupId)! });
  else if (hit.botId) {
    const bot = state.bots.find(b => b.id === hit.botId)!;
    openBotThread(dispatch, bot, hit.threadId, threadsShown);
  } else if (hit.groupId) {
    dispatch({ type: "select", id: hit.groupId });
    dispatch({ type: "switchGroupTask", groupId: hit.groupId, threadId: hit.threadId });
  }
}

/** Called only from the explicit continue button. Never use a stale search snippet as a write target. */
export async function continueSearchBranch(
  hit: Target, preview: SearchWindow, state: () => SearchState, dispatch: Dispatch, fork: boolean, signal: AbortSignal,
) {
  const leaf = preview.branchLeafId;
  if (preview.onActivePath || !hit.botId || !leaf || !preview.messages.some(row => row.id === hit.messageId)) throw missing();
  const page = preview.messages.some(row => row.id === leaf) ? preview : await fetchWindow(hit.threadId, leaf, signal);
  if (page.branchLeafId !== leaf || page.activeLeafId !== preview.activeLeafId || page.onActivePath) throw missing();
  const owner = currentThread(hit, state(), fork);
  if (owner?.activeLeafId && owner.activeLeafId !== preview.activeLeafId) throw new Error(t("search.branchChanged"));
  signal.throwIfAborted();
  // A sent write cannot be reliably cancelled. Always reconcile its response with the owning thread.
  const result = await api<{ activeLeafId: string }>(`/api/bots/${encodeURIComponent(hit.botId)}/active-branch`, {
    method: "POST", body: JSON.stringify({ messageId: leaf, threadId: hit.threadId, expectedActiveLeafId: preview.activeLeafId }),
  }).catch((error: unknown) => {
    if (error instanceof ApiError && error.body?.code === "active_branch_changed") throw new Error(t("search.branchChanged"));
    throw error;
  });
  if (!result.activeLeafId) throw missing();
  const activeLeafId = result.activeLeafId;
  if (fork) dispatch({ type: "forkPanelActive", threadId: hit.threadId, activeLeafId });
  else dispatch({
    type: "threadActive", threadId: hit.threadId, activeLeafId,
    ...(activeLeafId === leaf ? { searchTail: { messages: page.messages, hasMore: Boolean(page.hasMore) } } : {}),
  });
}
/** A version button can point outside a bounded historical window. Resolve its tail
 * before switching so the current conversation stays usable if loading fails. */
export async function switchUnloadedVersion(
  botId: string, threadId: string, messageId: string, state: () => SearchState, dispatch: Dispatch,
) {
  const hit = { botId, threadId, messageId };
  const owner = currentThread(hit, state(), false);
  if (!owner) throw missing();
  const signal = new AbortController().signal;
  const page = await fetchWindow(threadId, messageId, signal);
  if (!currentThread(hit, state(), false) || page.activeLeafId !== owner.activeLeafId) throw new Error(t("search.branchChanged"));
  await continueSearchBranch(hit, page, state, dispatch, false, signal);
}
