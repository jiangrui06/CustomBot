// @vitest-environment happy-dom
import { createElement, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { roomTopics } from "@/lib/room-topics";
import type { Group, Message } from "@/state/store";
import { GroupDeskContext, type GroupDeskTab } from "./group-desk-context";

const fixture = vi.hoisted(() => ({ dispatch: vi.fn(), reply: vi.fn(), write: true }));
vi.mock("@/state/store", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/state/store")>();
  return { ...original, useStore: () => ({ state: original.initialState, dispatch: fixture.dispatch }) };
});
vi.mock("@/lib/cloud-guest", () => ({ useCanWriteIn: () => fixture.write, useReactor: () => "user" }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
const { Transcript } = await import("./GroupView");
const { useRoomTopics } = await import("./RoomTopicPanel");
const ask: Message = { id: "ask", role: "user", kind: "text", text: "Check the report", at: 1 };
const answer: Message = {
  id: "answer", role: "bot", kind: "text", text: "Reviewed the scope.", roomTopicId: "ask", at: 2,
  from: { botId: "ada", name: "Ada", color: "blue" },
};
const next: Message = { ...ask, id: "next", replyToId: "answer", text: "What about pricing?", at: 3 };
const room: Group = {
  id: "room", threadId: "first", name: "Planning", memberIds: [], defaultResponder: { kind: "everyone" },
  bulletin: "", unread: false, createdAt: 1, messages: [ask, answer, next],
};

function Content({ group }: { group: Group }) {
  const { topics, onOpenTopic, panel } = useRoomTopics(group, [], false, fixture.reply);
  return createElement("div", null, createElement(Transcript, {
    group, topics, onOpenTopic, transcript: group.messages, messages: group.messages,
    members: [], onReply: fixture.reply, locale: "en",
  }), panel);
}

function Desk({ group }: { group: Group }) {
  const [tab, setTab] = useState<GroupDeskTab>(null);
  return createElement(GroupDeskContext.Provider, { value: { tab, setTab, available: true } }, createElement(Content, { group }));
}

let host: HTMLDivElement;
let root: Root;
function draw(group = room) { flushSync(() => root.render(createElement(Desk, { group }))); }
function click(selector: string) {
  const button = host.querySelector<HTMLButtonElement>(selector);
  expect(button, selector).not.toBeNull();
  flushSync(() => button!.click());
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("1280px"), addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
  fixture.dispatch.mockClear();
  fixture.reply.mockClear();
  fixture.write = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe("room topics", () => {
  it("indexes nested explicit references, never adjacent rows or a branch edge, and reconnects on history load", () => {
    const separate = { ...ask, id: "separate", parentId: ask.id };
    const topics = roomTopics([ask, separate, answer, next, { ...next, id: "optimistic-new" }]);
    expect(topics.get(ask.id)?.replies).toEqual([answer, next]);
    expect(topics.get(separate.id)?.root).toBe(separate);
    expect(topics.get(next.id)?.root).toBe(ask);
    expect(roomTopics([answer, next]).get(next.id)?.root).toBe(answer);
  });

  it("shows a file in the thread without offering a quote that the server would reject, and excludes cancelled text", () => {
    const attachment: Message = {
      ...answer, text: " ", attachments: [{ kind: "file", path: "/work/notes.md", name: "notes.md", mime: "text/markdown" }],
    };
    const cancelled = { ...answer, id: "cancelled", text: "The request was cancelled by the client." };
    draw({ ...room, messages: [ask, attachment, cancelled] });
    const row = host.querySelector('[data-mid="answer"] [data-message-row]')!;
    flushSync(() => row.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" })));
    expect(row.querySelector('[aria-label="Reply to message"]')).toBeNull();
    click('[data-topic-open="answer"]');
    expect(host.querySelector('[data-topic-message="answer"]')?.textContent).toContain("notes.md");
    expect(host.querySelector('[data-topic-message="cancelled"]')).toBeNull();
    expect(host.querySelector("[data-topic-reply]")).toBeNull();
    expect(fixture.reply).not.toHaveBeenCalled();
  });

  it("follows the chosen member's message, even after another member speaks in the same thread", () => {
    const handoff: Message = { ...answer, id: "handoff", from: { botId: "bob", name: "Bob", color: "green" } };
    draw({ ...room, messages: [ask, answer, handoff] });
    const row = host.querySelector('[data-mid="answer"] [data-message-row]')!;
    flushSync(() => row.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" })));
    click('[data-topic-open="answer"]');
    expect(host.querySelector('[data-topic-message="handoff"]')?.textContent).toContain("Bob");
    click("[data-topic-reply]");
    expect(fixture.reply).toHaveBeenCalledWith(answer);
  });

  it("opens a topic, tracks new replies, jumps to the exact message, and follows up through the group composer", () => {
    draw();
    click("[data-topic-summary]");
    expect(host.querySelectorAll("[data-topic-message]")).toHaveLength(3);
    draw({ ...room, messages: [...room.messages, { ...answer, id: "last", roomTopicId: "next" }] });
    expect(host.querySelectorAll("[data-topic-message]")).toHaveLength(4);
    click('[data-topic-message="answer"]');
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "focusMessage", threadId: "first", messageId: "answer" });
    expect(host.querySelector("[data-topic-panel]")).toBeNull();
    click("[data-topic-summary]");
    click("[data-topic-reply]");
    expect(fixture.reply).toHaveBeenCalledWith(ask);
    expect(host.querySelector("[data-topic-panel]")).toBeNull();
  });

  it("also starts from single messages, clears the panel across thread changes, and never enters a DM", () => {
    draw({ ...room, messages: [ask] });
    flushSync(() => host.querySelector("[data-message-row]")!.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" })));
    click('[data-topic-open="ask"]');
    expect(host.querySelectorAll("[data-topic-message]")).toHaveLength(1);
    draw({ ...room, threadId: "second" });
    expect(host.querySelector("[data-topic-panel]")).toBeNull();
    draw({ ...room, dm: true });
    expect(host.querySelector("[data-topic-open]")).toBeNull();
  });

  it("allows a reader to inspect and dismiss a topic without offering to write", () => {
    fixture.write = false;
    draw();
    click("[data-topic-summary]");
    expect(host.querySelector("[data-topic-reply]")).toBeNull();
    click("[data-topic-close]");
    expect(host.querySelector("[data-topic-panel]")).toBeNull();
    expect(fixture.reply).not.toHaveBeenCalled();
  });
});
