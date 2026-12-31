export type TurnOwner = {
  /** A matching terminal event or driver proof this attempt never started. Stop alone proves neither. */
  projectSettled?: boolean;
  projectTurnId?: string;
  threadId: string;
  generation: string;
  /** Already reported: Claude settles the follow-up interrupt as exit_before_result, which must not read as a second failure. */
  lazyClaimFailureReported?: boolean;
  computerParkedOn?: string;
};

/** Whole-turn claims on app-managed resources (a desktop, a browser session, a phone), so a screenshot and its click see the same desktop. Not a shell sandbox. */
export class TurnResources {
  private projectLeases?: {claim(resource:string,owner:TurnOwner):boolean;release(resource:string,owner:TurnOwner):void;needsReview?(resource:string):boolean};
  constructor(projectLeases?: TurnResources["projectLeases"]) { this.projectLeases=projectLeases; }
  projectNeedsReview(resource: string): boolean { return this.projectLeases?.needsReview?.(resource) ?? false; }
  private readonly owners = new Map<string, TurnOwner>();
  private readonly heldSince = new Map<string, number>();
  /** Only turns actually waiting: a lazy claim that failed once and moved on must not block the front. */
  private readonly waiters = new Map<string, TurnOwner[]>();
  private readonly waitOrder = new Map<string, number>();
  private nextWaitOrder = 0;
  private readonly waitStats = new Map<string, { ewmaMs: number; samples: number }>();
  private readonly claimListeners = new Set<(resource: string, owner: TurnOwner) => void>();

  /** Told each time a claim makes a turn a resource's new holder; returns the way to stop listening. */
  onClaim(listener: (resource: string, owner: TurnOwner) => void): () => void {
    this.claimListeners.add(listener);
    return () => { this.claimListeners.delete(listener); };
  }

  startWaiting(resource: string, owner: TurnOwner): number {
    const queue = this.waiters.get(resource);
    if (!queue) {
      this.waiters.set(resource, [owner]);
      this.waitOrder.set(waitKey(resource, owner), ++this.nextWaitOrder);
      return 1;
    }
    const index = queue.findIndex(waiting => sameOwner(waiting, owner));
    if (index >= 0) return index + 1;
    queue.push(owner);
    this.waitOrder.set(waitKey(resource, owner), ++this.nextWaitOrder);
    return queue.length;
  }

  stopWaiting(resource: string, owner: TurnOwner): void {
    this.waitOrder.delete(waitKey(resource, owner));
    const queue = this.waiters.get(resource);
    if (!queue) return;
    const next = queue.filter(waiting => !sameOwner(waiting, owner));
    if (next.length) this.waiters.set(resource, next);
    else this.waiters.delete(resource);
  }

  waitPosition(resource: string, owner: TurnOwner): number | undefined {
    const queue = this.waiters.get(resource);
    if (!queue) return undefined;
    const index = queue.findIndex(waiting => sameOwner(waiting, owner));
    return index < 0 ? undefined : index + 1;
  }

  noteWait(resource: string, waitedMs: number): void {
    if (!Number.isFinite(waitedMs) || waitedMs < 0) return;
    const sample = Math.min(waitedMs, 24 * 60 * 60_000);
    const stats = this.waitStats.get(resource);
    this.waitStats.set(resource, stats
      ? { ewmaMs: stats.ewmaMs + 0.25 * (sample - stats.ewmaMs), samples: stats.samples + 1 }
      : { ewmaMs: sample, samples: 1 });
  }

  waitEstimateMs(resource: string): number | undefined {
    return this.waitStats.get(resource)?.ewmaMs;
  }

  blocker(resource: string, owner: TurnOwner): TurnOwner | undefined {
    if (resource.startsWith("project-folder:")) {
      const folder = resource.slice("project-folder:".length).replace(/\\/g, "/").replace(/\/$/, "");
      for (const [key, holder] of this.owners) {
        if (!key.startsWith("project-folder:") || sameOwner(holder, owner)) continue;
        const held = key.slice("project-folder:".length).replace(/\\/g, "/").replace(/\/$/, "");
        if (folder === held || folder.startsWith(held + "/") || held.startsWith(folder + "/")) return holder;
      }
      return undefined;
    }
    const current = this.owners.get(resource);
    return current && !sameOwner(current, owner) ? current : undefined;
  }

  claim(resource: string, owner: TurnOwner): boolean {
    if (this.blocker(resource, owner)) return false;
    const existing = this.owners.get(resource);
    if (existing && sameOwner(existing, owner)) return true;
    if (resource.startsWith("project-folder:")) {
      const ticket = this.waitOrder.get(waitKey(resource, owner)) ?? Infinity;
      for (const [key, waiters] of this.waiters) {
        const first = waiters[0];
        if (first && !sameOwner(first, owner) && projectOverlap(resource, key) &&
            (this.waitOrder.get(waitKey(key, first)) ?? Infinity) < ticket) return false;
      }
    }
    // A current holder's revalidation never loses its own claim to this queue.
    const queue = this.waiters.get(resource);
    if (queue?.length && !sameOwner(queue[0]!, owner)) return false;
    if(resource.startsWith("project-folder:") && this.projectLeases && !this.projectLeases.claim(resource,owner))return false;
    if (queue?.length) {
      queue.shift();
      this.waitOrder.delete(waitKey(resource, owner));
      if (!queue.length) this.waiters.delete(resource);
    }
    this.owners.set(resource, owner);
    this.heldSince.set(resource, Date.now());
    for (const listener of this.claimListeners) listener(resource, owner);
    return true;
  }

  holder(resource: string): TurnOwner | undefined {
    return this.owners.get(resource);
  }

  holderSince(resource: string): number | undefined {
    return this.owners.has(resource) ? this.heldSince.get(resource) : undefined;
  }

  /** Browser seats share this waitlist, so only `computer:` resources count; a turn waits on one computer at a time. */
  computerWaitOf(owner: TurnOwner): { resource: string; position: number } | undefined {
    for (const resource of this.waiters.keys()) {
      const position = resource.startsWith("computer:") ? this.waitPosition(resource, owner) : undefined;
      if (position) return { resource, position };
    }
    return undefined;
  }

  owns(resource: string, owner: TurnOwner): boolean {
    const current = this.owners.get(resource);
    return Boolean(current && sameOwner(current, owner));
  }

  release(owner: TurnOwner): void {
    for (const [key, queue] of this.waiters) {
      this.waitOrder.delete(waitKey(key, owner));
      const next = queue.filter(waiting => !sameOwner(waiting, owner));
      if (next.length) this.waiters.set(key, next);
      else this.waiters.delete(key);
    }
    for (const [key, current] of this.owners) {
      if (sameOwner(current, owner)) this.drop(key);
    }
  }

  releaseOne(resource: string, owner: TurnOwner): void {
    if (this.owns(resource, owner)) this.drop(resource);
    this.stopWaiting(resource, owner);
  }

  private drop(resource: string): void {
    const owner=this.owners.get(resource);if(owner)this.projectLeases?.release(resource,owner);
    this.owners.delete(resource);
    this.heldSince.delete(resource);
  }

  free(resource: string): boolean {
    return !this.owners.has(resource);
  }
}

function sameOwner(a: TurnOwner, b: TurnOwner): boolean {
  return a.threadId === b.threadId && a.generation === b.generation;
}

function waitKey(resource: string, owner: TurnOwner) { return JSON.stringify([resource, owner.threadId, owner.generation]); }
function projectOverlap(a: string, b: string) {
  if (!b.startsWith("project-folder:")) return false;
  const clean = (value: string) => value.replace(/\\/g, "/").replace(/\/$/, "");
  a = clean(a); b = clean(b);
  return a === b || a.startsWith(b + "/") || b.startsWith(a + "/");
}
