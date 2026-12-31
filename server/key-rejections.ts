// The key itself is never kept, only a hash of it beside the provider's base URL.
import { createHash } from "node:crypto";

export const KEY_REJECTED_REASON = "The provider rejected this key. Change it in Settings → AI.";

// Reading a public model list cannot overturn a refusal from an actual inference.
const rejected = new Map<string, { source: "catalog" | "request" }>();
const pendingLists = new Map<string, symbol>();
const listeners = new Set<() => void>();

const fingerprint = (key: string) => createHash("sha256").update(key.trim()).digest("hex").slice(0, 32);
const markOf = (url: string, key: string) => `${url.trim().replace(/\/+$/, "")} ${fingerprint(key)}`;
const changed = () => { for (const listener of listeners) listener(); };

export function keyRejected(url: string, key: string): boolean {
  return rejected.size > 0 && rejected.has(markOf(url, key));
}

export function noteKeyRejected(url: string, key: string): void {
  const mark = markOf(url, key);
  pendingLists.delete(mark);
  const wasRejected = rejected.has(mark);
  rejected.set(mark, { source: "request" });
  if (!wasRejected) changed();
}

export function noteKeyAccepted(url: string, key: string): void {
  if (!rejected.size && !pendingLists.size) return;
  const mark = markOf(url, key);
  pendingLists.delete(mark);
  if (rejected.delete(mark)) changed();
}

/** An overlapping, older completion must not undo a newer refusal. */
export function beginKeyAttempt(url: string, key: string) {
  const mark = markOf(url, key);
  const before = rejected.get(mark);
  return () => {
    if (before && rejected.get(mark) === before) noteKeyAccepted(url, key);
  };
}

/** Only the latest list request for these credentials may change their state. */
export function beginCatalogCheck(url: string, key: string) {
  const mark = markOf(url, key);
  const ticket = Symbol();
  pendingLists.set(mark, ticket);
  return (result: "accepted" | "authenticated" | "rejected" | "unknown") => {
    if (pendingLists.get(mark) !== ticket) return;
    pendingLists.delete(mark);
    if (result === "rejected") {
      const prior = rejected.get(mark);
      rejected.set(mark, { source: prior?.source ?? "catalog" });
      if (!prior) changed();
    } else if (result === "authenticated" || (result === "accepted" && rejected.get(mark)?.source === "catalog")) {
      if (rejected.delete(mark)) changed();
    }
  };
}

export function forgetKey(key: string): void {
  if (rejected.size === 0) return;
  const suffix = ` ${fingerprint(key)}`;
  const before = rejected.size;
  for (const mark of rejected.keys()) if (mark.endsWith(suffix)) rejected.delete(mark);
  if (rejected.size !== before) changed();
}

export function onKeyRejectionChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** xAI answers a wrong key with HTTP 400, not 401. */
export function rejectsKey(status: number, body: string): boolean {
  if (/\b(?:quota|billing|credits?|rate.?limit|insufficient.?(?:balance|funds))\b/i.test(body)) return false;
  if (status === 401) return true;
  if (status !== 400 && status !== 403) return false;
  return /\binvalid_api_key\b|\b(?:invalid|incorrect|revoked|expired|disabled|deactivated)[ _-]?(?:api[ _-]?)?key\b|\bapi[ _-]?key (?:is |was |has been )?(?:invalid|incorrect|revoked|expired|disabled|not valid)\b/i.test(body);
}
