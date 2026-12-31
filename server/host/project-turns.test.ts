import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { TurnNotStartedError } from "../contracts.ts";
import { ProjectLeaseStore } from "../project-lease-store.ts";
import { TurnResources, type TurnOwner } from "../turn-resources.ts";
import { createProjectTurns } from "./project-turns.ts";

function fixture() {
  const folder = mkdtempSync(join(tmpdir(), "turn-owner-"));
  const leases = new ProjectLeaseStore(join(folder, "leases.db"), async () => null);
  const resources = new TurnResources(leases);
  const current = new Map<string, TurnOwner>();
  const host = createProjectTurns({
    leases, resources, profile: folder, owner: thread => current.get(thread),
    waiting: () => { throw new Error("unexpected wait"); },
  });
  const begin = async (generation: string) => {
    const owner = { threadId: "thread", generation };
    current.set(owner.threadId, owner);
    await host.claim(owner, folder, () => true);
    return owner;
  };
  return { leases, host, begin, close: () => {
    leases.close();
    rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  } };
}

const request = { threadId: "thread", text: "One request" };

it("drops a claim on cancellation or any setup exception before dispatch, but cannot send after release", async () => {
  const f = fixture();
  try {
    const owner = await f.begin("setup");
    f.host.release(owner);
    expect(await f.leases.list()).toEqual([]);
    let calls = 0;
    await expect(f.host.dispatch(owner, request, async () => {
      calls++;
      return { turnId: "late" };
    })).rejects.toThrow();
    expect(calls).toBe(0);
  } finally { f.close(); }
});

it.each([
  { current: true, message: "failed before prompt", mayRecover: true },
  { current: false, message: "superseded by Stop", mayRecover: false },
  { current: true, message: "spawn node EAGAIN", mayRecover: false },
])("separates non-start cleanup from backup admission for $message", async ({ current, message, mayRecover }) => {
  const f = fixture();
  try {
    const owner = await f.begin("primary");
    const failure = new TurnNotStartedError("primary", message);
    await expect(f.host.dispatch(owner, request, () => {
      f.host.started("thread", "primary");
      throw failure;
    })).rejects.toBe(failure);
    expect(f.host.failed(owner, failure, () => current)).toEqual({ claimed: current, mayRecover });
    f.host.release(owner);
    expect(await f.leases.list()).toEqual([]);
    const replacement = await f.begin("replacement");
    f.host.release(owner);
    expect(await f.leases.list()).toMatchObject([{ phase: "running" }]);
    f.host.release(replacement);
  } finally { f.close(); }
});

it("keeps a running folder through stale events and settles a matching completion before the send promise resolves", async () => {
  const f = fixture();
  try {
    const owner = await f.begin("first");
    await f.host.dispatch(owner, request, async () => {
      f.host.started("thread", "active");
      f.host.completed("thread", "previous");
      expect(await f.leases.list()).toMatchObject([{ phase: "running" }]);
      f.host.completed("thread", "active");
      f.host.release(owner);
      return { turnId: "active" };
    });
    expect(await f.leases.list()).toEqual([]);
  } finally { f.close(); }
});

it.each([true, false])("retains a dispatched hold without matching proof, with a bound turn %s", async bound => {
  const f = fixture();
  try {
    const owner = await f.begin("primary");
    await f.host.dispatch(owner, request, async () => {
      if (bound) f.host.started("thread", "active");
      return { turnId: "active" };
    });
    f.host.completed("thread", "obsolete");
    if (bound) f.host.acceptedCompletion("thread", "obsolete");
    expect(f.host.failed(owner, new Error("TurnNotStartedError"), () => true).mayRecover).toBe(false);
    f.host.release(owner);
    expect(await f.leases.list()).toMatchObject([{ phase: "uncertain" }]);
    await expect(f.begin("blocked")).rejects.toThrow("未确认");
  } finally { f.close(); }
});

it("accepts only a filtered completion for an adapter without a start event", async () => {
  const f = fixture();
  try {
    const owner = await f.begin("room");
    await f.host.dispatch(owner, request, async () => ({ turnId: "reply" }));
    f.host.acceptedCompletion("thread", "reply");
    f.host.release(owner);
    expect(await f.leases.list()).toEqual([]);
  } finally { f.close(); }
});
