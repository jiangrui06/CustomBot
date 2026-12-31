import { createHash } from "node:crypto";
import { canonicalJson } from "../shared/package-format.ts";
import { readManifest } from "./skills.ts";
import { readMemoryDoc, threadNotesPath } from "./memory-store.ts";
import { memoryFilesOnDisk } from "./workspace.ts";
import type { Store } from "./store.ts";
import type { RoutineManager } from "./routines.ts";
import type { KnowledgeStore } from "./knowledge.ts";

// This is a precondition for automatic compensation only. A published bot can
// already have work outside its profile, including edits in another window.
export function creationRollbackTag(
  id: string, store: Store, routines: RoutineManager | null, knowledge?: Pick<KnowledgeStore, "bound" | "archives">,
): string | undefined {
  const bot = store.bot(id);
  if (!bot?.creationReceipt || bot.busy || bot.tasks?.some(task => task.busy) ||
    store.groups.some(group => group.memberIds.includes(id)) ||
    knowledge?.bound(`bot:${id}`).length || knowledge?.archives(id).length ||
    routines?.listRoutines().some(routine => routine.botId === id)) return;
  try {
    // Private notes are intentionally absent from the shared memory index.
    const threads = new Set([bot.threadId, ...(bot.tasks ?? []).map(task => task.threadId)]);
    for (const thread of threads) {
      if (readMemoryDoc(id, threadNotesPath(thread)).exists) return;
    }
    // Size and mtime alone cannot identify an edit on all filesystems.
    const memory = memoryFilesOnDisk(id).map(file => [file.path, readMemoryDoc(id, file.path).hash]);
    const version = canonicalJson([bot, store.messagesFor(bot.threadId), memory, readManifest(id)]);
    return `"${createHash("sha256").update(version).digest("hex")}"`;
  } catch {
    // Unreadable state cannot authorize cleanup or invalidate an already committed POST.
    return undefined;
  }
}
