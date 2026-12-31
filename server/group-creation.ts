import { createHash } from "node:crypto";
import { canonicalJson } from "../shared/package-format.ts";
import type { RequestAuth } from "./request-auth.ts";
import type { GroupRecord } from "./store.ts";

export type GroupCreation = { key: string; request: string };
const digest = (value: unknown) => createHash("sha256").update(canonicalJson(value)).digest("hex");

export function groupCreation(key: string, auth: RequestAuth, body: unknown): GroupCreation {
  const caller = auth.kind === "session" ? auth.session.id : auth.companionDevice;
  return { key: digest(key), request: digest([auth.kind, caller, body]) };
}

/** A retry may launch the first task. Do not attach it to another conversation or changed instructions. */
export function groupSetupDigest(group: GroupRecord): string {
  return digest([
    group.id, group.threadId, group.name, group.memberIds, group.section,
    group.bulletin, group.cwd, group.defaultResponder, group.setupCompletedAt, group.setupSkippedAt,
  ]);
}
