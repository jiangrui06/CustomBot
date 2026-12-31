type Speaker = { botId: string };

/** Each dispatch gets a distinct speaker object, even for consecutive turns by
 * the same bot. Keep the display-only topic separate from public speaker data,
 * request ownership and the quote used to route a follow-up. */
export class RoomTopicTurns {
  private readonly turns = new WeakMap<Speaker, { turnId: string; messageId: string }>();

  bind(speaker: Speaker, turnId: string, messageId: string) {
    this.turns.set(speaker, { turnId, messageId });
  }

  terminalPatch({ speaker, turnId, from, ok, stopped }: {
    speaker: Speaker | undefined;
    turnId: string;
    from: Speaker | undefined;
    ok: boolean;
    stopped: boolean;
  }): { turnSucceeded: boolean; roomTopicId?: string } {
    const topic = speaker && this.turns.get(speaker);
    if (ok && !stopped && topic?.turnId === turnId && from?.botId === speaker?.botId) {
      return { turnSucceeded: ok, roomTopicId: topic.messageId };
    }
    return { turnSucceeded: ok };
  }
}
