import { expect, it, vi } from "vitest";
import { Store } from "../store.ts";
import { createRoomHoldsHost } from "./room-holds-host.ts";

it("consumes a pending interruption once, only for the active speaker in each room thread", async () => {
  const store = new Store(() => ({ instanceId: "claude", model: "claude-sonnet-5" }));
  const ada = store.createBot({ name: "Ada" });
  const ben = store.createBot({ name: "Ben" });
  const room = store.createGroup("Review", [ada.id, ben.id]);
  const original = room.threadId;
  const other = store.createGroupTask(room.id, "Design")!.threadId;
  const current = store.createGroupTask(room.id, "Tests")!.threadId;
  const closeOpenApprovals = vi.fn();
  const host = createRoomHoldsHost({
    store,
    groupSpeakers: new Map([
      [original, { botId: ada.id }],
      [other, { botId: ben.id }],
      [current, { botId: ada.id }],
    ]),
    threadLanguage: () => "en",
    runningTurnInstance: () => null,
    closeOpenApprovals,
  });

  await host.interruptHeldMember(room.id, ada.id);
  expect(closeOpenApprovals).toHaveBeenCalledTimes(2);
  expect(closeOpenApprovals).not.toHaveBeenCalledWith(other);
  expect(host.takeHeldInterrupt(other, ada.id)).toBe(false);
  expect(host.takeHeldInterrupt(current, ben.id)).toBe(false);
  for (const threadId of [current, original]) {
    expect(host.takeHeldInterrupt(threadId, ada.id)).toBe(true);
    expect(host.takeHeldInterrupt(threadId, ada.id)).toBe(false);
  }
});
