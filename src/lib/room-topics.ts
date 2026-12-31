import type { Message } from "@/state/store";
import { isCancelledTranscriptRow } from "../../shared/client-cancel";
import { isPureLeakedSystemHarnessMessage } from "../../shared/system-message-guard";

export interface RoomTopic {
  root: Message;
  replies: Message[];
}

function savedRoomText(message: Message) {
  return message.kind === "text" && !message.queued && !message.id.startsWith("optimistic-") &&
    !message.id.startsWith("live:") && !isCancelledTranscriptRow(message);
}

function hasBody(message: Message) {
  return Boolean(message.text?.trim()) && (message.role === "user" || !isPureLeakedSystemHarnessMessage(message.text));
}

/** Match the room text accepted by server/replies.ts. File-only rows can
 * still be inspected in their existing topic, but cannot be quoted. */
export function canQuoteRoomText(message: Message): boolean {
  return savedRoomText(message) && hasBody(message);
}

/** Index only this room task's loaded path. The transcript parent is a branch edge,
 * never a reply. An unloaded quote becomes a local root until older rows arrive. */
export function roomTopics(messages: readonly Message[]): Map<string, RoomTopic> {
  const topics = new Map<string, RoomTopic>();
  for (const message of messages) {
    if (!savedRoomText(message) || message.template || message.publishedPage ||
      (!message.attachments?.length && !hasBody(message))) continue;
    const parent = message.replyToId ?? (message.role === "bot" ? message.roomTopicId ?? message.requestMessageId : undefined);
    // Only earlier rows can be the target. Bad references cannot form a cycle.
    const topic = parent ? topics.get(parent) : undefined;
    if (topic) topic.replies.push(message);
    topics.set(message.id, topic ?? { root: message, replies: [] });
  }
  return topics;
}
