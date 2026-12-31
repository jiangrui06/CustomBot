import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Action, Bot, Group, Message } from "@/state/store";

const fixture = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("@/state/api", async (original) => ({
  ...await original<typeof import("@/state/api")>(),
  api: (...args: unknown[]) => fixture.api(...args),
}));
const { readSearchContext, continueSearchBranch, openSearchConversation, switchUnloadedVersion } = await import("./search-context");

const message = (n: number): Message => ({ id: `m${n}`, parentId: n ? `m${n-1}` : null, role: "bot", kind: "text", text: `message ${n}`, at: n });
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, index) => message(from + index));
const bot = { id: "scout", name: "Scout", threadId: "t", activeLeafId: "m9999", tasks: [], messages: range(9800, 10000), hasMore: true } as unknown as Bot;
const group = { id: "room", name: "Room", threadId: "rt", memberIds: [], messages: range(9800, 10000), hasMore: true } as unknown as Group;
const hit = { name: "Scout", role: "bot" as const, kind: "text", at: 0, snippet: "message 0", matchStart: 0, matchLength: 7, onActivePath: true, messageId: "m0" };
const page = { messages: range(0,41), activeLeafId: "m9999", branchLeafId: "m9999", onActivePath: true, hasMore: false, hasMoreAfter: true };
const direct = { ...hit, botId: bot.id, threadId: "t" };
const state = { bots: [bot], groups: [group], forkPanel: null };
const signal = new AbortController().signal;
let actions: Action[];
const dispatch = (action: Action) => { actions.push(action); };

beforeEach(() => {
  actions = [];
  fixture.api.mockReset().mockResolvedValue(page);
});

describe("read-only message location", () => {
  it.each([direct, { ...hit, groupId: group.id, threadId: "rt" }, { ...direct, threadId: "different" }])(
    "loads a bounded window in $threadId, preserving all held rows without filling a 9800-message gap", async target => {
      const result = await readSearchContext(target, state, false, signal);
      expect(fixture.api).toHaveBeenCalledExactlyOnceWith(
        `/api/threads/${target.threadId}/messages?around=m0&limit=41&branch=target`, { signal },
      );
      expect(result.messages).toHaveLength(41);
      expect(result.messages[0]?.id).toBe("m0");
      expect(bot.messages[0]?.id).toBe("m9800");
      expect(group.messages).toHaveLength(200);
    });
  it("uses an already loaded complete path without fetching it or showing a sibling", async () => {
    const loaded = { ...bot, messages: [...range(0, 5), { ...message(5), id: "sibling", parentId: "m1" }], activeLeafId: "m4", hasMore: false };
    const result = await readSearchContext(direct, { ...state, bots: [loaded] }, false, signal);
    expect(result.messages).toEqual(range(0,5));
    expect(fixture.api).not.toHaveBeenCalled();
  });
  it("never accepts an unscoped response from an older server", async () => {
    fixture.api.mockResolvedValueOnce({ messages: page.messages, activeLeafId: page.activeLeafId });
    await expect(readSearchContext(direct, state, false, signal)).rejects.toThrow();
  });
  it("does not write on cancellation, changed active leaf or a hit already on the active path", async () => {
    const candidate = { ...page, onActivePath: false, branchLeafId: "m40" };
    for (const [preview, controller] of [[candidate, AbortSignal.abort()], [page, signal], [{...candidate,activeLeafId:"other"},signal]] as const) {
      await expect(continueSearchBranch(direct, preview, () => state, dispatch, false, controller)).rejects.toThrow();
    }
    expect(fixture.api).not.toHaveBeenCalled();
    expect(actions).toEqual([]);
  });
  it("prepares the selected branch's own tail before switching to a leaf outside the preview", async () => {
    const head = { ...page, onActivePath: false, branchLeafId: "m99" };
    const tail = { ...head, messages: range(59,100), hasMore: true, hasMoreAfter: false };
    fixture.api.mockResolvedValueOnce(tail).mockResolvedValueOnce({ activeLeafId: "m99" });
    await continueSearchBranch(direct, head, () => state, dispatch, false, signal);
    expect(fixture.api.mock.calls[0]?.[0]).toMatch(/around=m99/);
    expect(fixture.api.mock.calls[1]?.[1].method).toBe("POST");
    expect(actions).toEqual([{type:"threadActive", threadId:"t", activeLeafId:"m99", searchTail:{ messages:tail.messages, hasMore:true }}]);
  });
  it("only navigates on an explicit open, including a room's other task", () => {
    openSearchConversation({ ...hit, groupId: group.id, threadId: "other" }, state, dispatch, false);
    expect(actions).toEqual([{ type:"select", id:group.id }, { type:"switchGroupTask", groupId:group.id, threadId:"other" }]);
    expect(fixture.api).not.toHaveBeenCalled();
  });
});

it("restores an unloaded sibling's actual leaf only after the window and guarded switch succeed", async () => {
  fixture.api.mockResolvedValueOnce({ ...page, onActivePath: false, branchLeafId: "m40" })
    .mockResolvedValueOnce({ activeLeafId: "m40" });
  await switchUnloadedVersion(bot.id, "t", "m0", () => state, dispatch);
  expect(fixture.api).toHaveBeenCalledTimes(2);
  expect(actions).toEqual([{ type: "threadActive", activeLeafId: "m40", threadId: "t", searchTail: { messages: page.messages, hasMore: false } }]);
  actions = [];
  fixture.api.mockRejectedValueOnce(new Error("unavailable"));
  await expect(switchUnloadedVersion(bot.id, "t", "m0", () => state, dispatch)).rejects.toThrow("unavailable");
  expect(actions).toEqual([]);
  expect(fixture.api).toHaveBeenCalledTimes(3);
});
