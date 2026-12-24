import type { ProviderInstance } from "../contracts.ts";
import { applyHoldDirective, classifyHoldDirective, heldMemberLine, rememberHeldMessage } from "../room-holds.ts";
import { mentionedBots } from "../room-responders.ts";
import type { Store, BotRecord, GroupRecord } from "../store.ts";

export interface RoomHoldsHostDeps {
  store: Pick<Store, "group" | "bot" | "groupTasks" | "activePath" | "appendMessage" | "patchGroup">;
  groupSpeakers: ReadonlyMap<string, { botId: string }>;
  threadLanguage(threadId: string): string | undefined;
  runningTurnInstance(bot: BotRecord, threadId: string): ProviderInstance | null;
  closeOpenApprovals(threadId: string): void;
}

export function createRoomHoldsHost(deps: RoomHoldsHostDeps) {
  const { store, groupSpeakers, threadLanguage, runningTurnInstance, closeOpenApprovals } = deps;
  const heldInterrupts = new Set<string>();

  function roomHeld(group: GroupRecord | null | undefined, botId: string): boolean {
    return Boolean(group && !group.dm && group.holds?.[botId]);
  }

  function roomThreadIds(group: GroupRecord): string[] {
    return [...new Set([group.threadId, ...(group.dm ? [] : store.groupTasks(group.id).map((task) => task.threadId))])];
  }

  function latestRoomTextId(threadId: string): string | undefined {
    return store.activePath(threadId).findLast((message) => message.kind === "text" && Boolean(message.text))?.id;
  }

  function noteHeldSkip(groupId: string, threadId: string, bot: BotRecord, messageId: string | undefined): void {
    const group = store.group(groupId);
    const hold = group?.holds?.[bot.id];
    if (!group || !hold) return;
    const heldMessages = messageId
      ? rememberHeldMessage(group.heldMessages, bot.id, { threadId, messageId })
      : group.heldMessages;
    store.patchGroup(groupId, {
      ...(heldMessages !== group.heldMessages ? { heldMessages } : {}),
      ...(hold.noted ? {} : { holds: { ...group.holds, [bot.id]: { ...hold, noted: true } } }),
    });
    if (hold.noted) return;
    store.appendMessage(threadId, {
      role: "bot",
      kind: "activity",
      from: { botId: bot.id, name: bot.name, color: bot.color },
      tool: { name: heldMemberLine(bot.name, threadLanguage(threadId)), ok: false },
    });
  }

  async function interruptHeldMember(groupId: string, botId: string): Promise<void> {
    const group = store.group(groupId);
    const bot = store.bot(botId);
    if (!group || !bot) return;
    for (const threadId of roomThreadIds(group)) {
      if (groupSpeakers.get(threadId)?.botId !== botId) continue;
      heldInterrupts.add(`${threadId}:${botId}`);
      await runningTurnInstance(bot, threadId)?.adapter.interruptTurn(threadId).catch(() => {});
      closeOpenApprovals(threadId);
    }
  }

  /** Applied at accept, before the message queues behind a busy room, so a stop reaches a member working now. */
  function applyRoomHoldsFromMessage(groupId: string, text: string, mentions?: readonly string[]): void {
    const group = store.group(groupId);
    if (!group || group.dm) return;
    const members = group.memberIds
      .map((id) => store.bot(id))
      .filter((bot): bot is BotRecord => Boolean(bot) && !bot!.hidden);
    const mentioned = mentionedBots(text, members, mentions).map((bot) => bot.id);
    const change = applyHoldDirective(group.holds, classifyHoldDirective(text, mentioned), members.map((bot) => bot.id), Date.now());
    if (!change.held.length && !change.released.length) return;
    store.patchGroup(groupId, { holds: change.holds });
    for (const botId of change.held) void interruptHeldMember(groupId, botId);
  }

  function setRoomHold(groupId: string, botId: string, held: boolean): GroupRecord | null {
    const group = store.group(groupId);
    if (!group || group.dm || !group.memberIds.includes(botId)) return null;
    const directive = held
      ? { hold: [botId], holdAll: false, release: [], releaseAll: false }
      : { hold: [], holdAll: false, release: [botId], releaseAll: false };
    const change = applyHoldDirective(group.holds, directive, group.memberIds, Date.now());
    if (change.held.length || change.released.length) store.patchGroup(groupId, { holds: change.holds });
    if (held) void interruptHeldMember(groupId, botId);
    return store.group(groupId) ?? null;
  }

  function takeHeldInterrupt(threadId: string, botId: string): boolean {
    return heldInterrupts.delete(`${threadId}:${botId}`);
  }

  return {
    roomHeld, roomThreadIds, latestRoomTextId, noteHeldSkip, interruptHeldMember,
    applyRoomHoldsFromMessage, setRoomHold, takeHeldInterrupt,
  };
}
