import { branchLeafFrom } from "../shared/conversation-branch.ts";
import { prepared, readStoredActiveLeaf } from "./message-db.ts";
import type { Message } from "./store.ts";

// Project only the links needed by a search, never every message body or attachment.
// Older transcripts omit parentId to mean the previous row. JSON null is an explicit root.
const LINKS = `SELECT id, at, (role = 'user' AND kind = 'text') AS editable, json_extract(json, '$.parentId') AS parentId,
  json_type(json, '$.parentId') IS NULL AS legacy
  FROM messages WHERE thread_id = ? ORDER BY rowid`;
const WINDOW = `SELECT m.json FROM json_each(?) AS wanted CROSS JOIN messages m
  WHERE m.thread_id = ? AND m.id = wanted.value ORDER BY wanted.key`;
type Link = Pick<Message, "id" | "at"> & { parentId: string | null; legacy: number; editable: number };
type Index = {
  links: Link[];
  byId: Map<string, Link>;
  leaf: string | null;
  active: Map<string, number>;
  path: string[];
};

// Search and its preview usually share a snapshot. The prepared statement belongs to one
// open database. A replacement connection, writes here or commits elsewhere invalidate it.
const MAX_LINKS = 32_000;
const MAX_THREADS = 32;
const cache = new Map<string, Index>();
let cachedLinks = 0;
let connection: ReturnType<typeof prepared> | undefined;
let writes = -1;
let version = -1;

function lineage(byId: Map<string, Link>, leaf: string | null): string[] {
  const path: string[] = [];
  let row = leaf ? byId.get(leaf) : undefined;
  while (row && path.length < byId.size) {
    path.push(row.id);
    row = row.parentId ? byId.get(row.parentId) : undefined;
  }
  // Never repeat a row if an imported chain contains a cycle.
  return row ? [] : path.reverse();
}

function branchIndex(threadId: string): Index {
  const check = prepared("SELECT total_changes() AS writes");
  const changed = check.get()!.writes as number;
  const external = prepared("PRAGMA data_version").get()!.data_version as number;
  if (connection !== check || writes !== changed || version !== external) {
    cache.clear();
    cachedLinks = 0;
    connection = check;
    writes = changed;
    version = external;
  }
  const held = cache.get(threadId);
  if (held) return held;
  const links = prepared(LINKS).all(threadId) as unknown as Link[];
  const byId = new Map<string, Link>();
  let previous: string | null = null;
  for (const link of links) {
    if (link.legacy) link.parentId = previous;
    previous = link.id;
    byId.set(link.id, link);
  }
  const leaf = readStoredActiveLeaf(threadId) || previous;
  const path = lineage(byId, leaf);
  const active = new Map(path.map((id, index) => [id, index]));
  const index = { links, byId, leaf, path, active };
  if (links.length && links.length <= MAX_LINKS) {
    while (cache.size >= MAX_THREADS || cachedLinks + links.length > MAX_LINKS) {
      const oldest = cache.keys().next().value!;
      cachedLinks -= cache.get(oldest)!.links.length;
      cache.delete(oldest);
    }
    cache.set(threadId, index);
    cachedLinks += links.length;
  }
  return index;
}

/** Group visible hits before visiting each thread once. Retain only matching hits,
 * never every thread's path beyond the shared cache budget. */
export function activeSearchMatches<T extends { threadId: string; messageId: string }>(hits: readonly T[]): Set<T> {
  const byThread = new Map<string, T[]>();
  for (const hit of hits) {
    const batch = byThread.get(hit.threadId);
    if (batch) batch.push(hit);
    else byThread.set(hit.threadId, [hit]);
  }
  const matches = new Set<T>();
  for (const [threadId, batch] of byThread) {
    const active = branchIndex(threadId).active;
    for (const hit of batch) if (active.has(hit.messageId)) matches.add(hit);
  }
  return matches;
}

/** A read-only view on the exact branch that continuing from the target would select.
 * A shared ancestor stays on the currently selected branch, including older versions. */
export function branchWindow(threadId: string, id: string, limit: number, loadLegacy: () => unknown) {
  let index = branchIndex(threadId);
  if (!index.links.length) {
    loadLegacy();
    index = branchIndex(threadId);
  }
  if (!index.byId.has(id)) return null;
  const activeAt = index.active.get(id);
  const onActivePath = activeAt !== undefined;
  const branchLeafId = onActivePath ? index.leaf : branchLeafFrom(index.links, id);
  const path = onActivePath ? index.path : lineage(index.byId, branchLeafId);
  const position = activeAt ?? path.indexOf(id);
  if (position < 0) return null;
  const start = Math.max(0, Math.min(position - Math.floor((limit - 1) / 2), path.length - limit));
  const ids = path.slice(start, start + limit);
  // A path window omits sibling bodies. Keep version controls usable, even when
  // every newer revision is outside the held range and cannot be paged in with 'before'.
  const versions = new Map<string | null, Link[]>();
  for (const key of ids) {
    const link = index.byId.get(key)!;
    if (link.editable) versions.set(link.parentId, []);
  }
  if (versions.size) for (const link of index.links) {
    if (link.editable) versions.get(link.parentId)?.push(link);
  }
  const rows = prepared(WINDOW).all(JSON.stringify(ids), threadId);
  const messages = rows.map((row) => {
    const message = JSON.parse(row.json as string) as Message;
    if (message.parentId === undefined) message.parentId = index.byId.get(message.id)!.parentId;
    const siblings = versions.get(message.parentId ?? null);
    if (message.role === "user" && message.kind === "text" && siblings && siblings.length > 1) {
      return { ...message, editVersionIds: siblings.sort((a, b) => a.at - b.at).map(link => link.id) };
    }
    return message;
  });
  if (messages.length !== ids.length || messages.some((message, i) => message.id !== ids[i])) return null;
  return { messages, hasMore: start > 0, hasMoreAfter: start + messages.length < path.length,
    activeLeafId: index.leaf, branchLeafId, onActivePath };
}
