/** Navigation links within a conversation. None grant access to the referenced message. */
export interface MessageLinks {
  /** The preceding message in the thread tree. Null marks a root. */
  parentId?: string | null;
  /** Explicit user or assistant quote. */
  replyToId?: string;
  /** Display-only grouping of a member's final answer under the original room message. */
  roomTopicId?: string;
}
