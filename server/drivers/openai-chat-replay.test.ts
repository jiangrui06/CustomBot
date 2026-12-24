import { expect, it } from "vitest";
import { fingerprint, replayDelivered } from "./openai-chat-replay.ts";

it("matches repeated prompts to the correct preceding reply, in delivery order", () => {
  const transcript = [
    { role: "assistant", text: "A" }, { role: "user", text: "继续" },
    { role: "assistant", text: "B" }, { role: "user", text: "继续" },
  ] as const;
  const a = { text: "继续", after: fingerprint("A"), sent: "context A", volatile: "one" };
  const b = { text: "prefix\n\n继续", after: fingerprint("B"), sent: "context B", volatile: "two" };
  const unrelated = { ...b, after: fingerprint("another reply"), sent: "other context" };
  const replay = replayDelivered(transcript, [a, b, unrelated]);
  expect([...replay.content]).toEqual([[1, a.sent], [3, b.sent]]);
  expect(replay.matched).toEqual([a, b]);
  expect(replay.volatile).toBe("two");
});

it("enforces the replay budget in UTF-8 bytes and excludes over-budget metadata", () => {
  const transcript = [{ role: "user", text: "问" }] as const;
  const record = { text: "问", after: "", sent: "字".repeat(8000) + "问", volatile: "only if delivered" };
  expect(replayDelivered(transcript, [record]).content.get(0)).toBe(record.sent);
  const over = replayDelivered(transcript, [{ ...record, sent: record.sent + "!" }]);
  expect(over.content.size).toBe(0);
  expect(over.volatile).toBeUndefined();
});
