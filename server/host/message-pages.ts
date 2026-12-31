import type { Message, Store } from "../store.ts";
import { branchWindow } from "../branch-history.ts";
import { messagesAround } from "../thread-history.ts";
import { toolResultPrefix } from "../tool-results.ts";

const MESSAGE_PAGE_MAX = 200;
/** How much of a tool step's output a conversation page or a live frame carries: the rest is fetched when the step is
 * opened, so switching to a conversation full of tool steps stays light. */
export const TOOL_OUTPUT_PREVIEW = 1_000;

/** undefined = absent, null = present but unusable (the caller answers 400). */
export function pageSize(raw: string | null): number | null | undefined {
  if (raw === null) return undefined;
  const size = Number(raw);
  if (!Number.isInteger(size) || size < 0) return null;
  return Math.min(size, MESSAGE_PAGE_MAX);
}

export function slimMessage(message: Message): Message | Record<string, unknown> {
  if (message.kind !== "screen" || !message.png) return message;
  const { png: _png, ...rest } = message;
  return { ...rest, hasImage: true };
}

/** A message as a conversation page and a live `message` or `message.patch` frame carry it: slimmed, and a plain tool
 * step's long output cut to a preview marked `clipped`. Input stays whole (labels parse it), and so do rows whose tool output is the reply itself (a teammate's
 * result, a relayed message, a handoff). */
export function pageMessage(message: Message): Message | Record<string, unknown> {
  const slim = slimMessage(message);
  const tool = message.tool;
  if (!tool || message.kind !== "activity" || message.relay || message.roomRequest || message.comm || message.threadRef) return slim;
  const output = tool.output;
  if (output === undefined || output.length <= TOOL_OUTPUT_PREVIEW) return slim;
  return { ...slim, tool: { ...tool, output: toolResultPrefix(output, TOOL_OUTPUT_PREVIEW), clipped: true } };
}

function missingBranch(messages: Message[], activeLeafId: string): boolean {
  const byId = new Map(messages.map(message => [message.id, message]));
  let current = byId.get(activeLeafId);
  if (!current) return true;
  for (let left = messages.length; left && current.parentId; left--) {
    const parent = byId.get(current.parentId);
    if (!parent) {
      // The oldest row is normally missing its parent. Keep the raw tail if the
      // gap represents versions of that same first message.
      return current !== messages[0] && messages[0]?.parentId !== current.parentId;
    }
    current = parent;
  }
  return false;
}

/** A conversation's messages one page at a time (newest first when `before` is absent), and the page around one message. */
export function messagePages(store: Pick<Store, "messagesFor" | "messagesTail" | "messagesBefore" | "activeLeaf">) {
  function messagePage(threadId: string, limit: number | undefined, snapshot = true) {
    if (limit === undefined) {
      return { messages: store.messagesFor(threadId), activeLeafId: store.activeLeaf(threadId) };
    }
    const tail = store.messagesTail(threadId, limit);
    // A much newer sibling may fill the physical tail, even after someone selected an older
    // branch. A reply there can also be present without its parent. Keep ordinary mixed pages
    // (and their version controls) intact; never substitute a window for physical pagination.
    if (snapshot && limit > 0 && tail.hasMore && tail.activeLeafId && missingBranch(tail.messages, tail.activeLeafId)) {
      const selected = messageWindow(threadId, tail.activeLeafId, limit, "target");
      if (selected?.activeLeafId === tail.activeLeafId) return selected;
    }
    return { ...tail, messages: tail.messages.map(pageMessage) };
  }

  function messagePageBefore(threadId: string, before: string, limit: number) {
    const page = store.messagesBefore(threadId, before, limit);
    return page ? { ...page, messages: page.messages.map(pageMessage) } : null;
  }

  function messageWindow(threadId: string, messageId: string, limit: number, branch?: "target") {
    const page = branch === "target"
      ? branchWindow(threadId, messageId, limit, () => store.messagesFor(threadId))
      : messagesAround(threadId, messageId, limit, () => ({ messages: store.messagesFor(threadId), activeLeafId: store.activeLeaf(threadId) }));
    return page ? { ...page, messages: page.messages.map(pageMessage) } : null;
  }

  return { messagePage, messagePageBefore, messageWindow };
}
