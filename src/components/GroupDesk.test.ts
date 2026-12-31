import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { composeMessage } from "@/lib/composer-attachments";
import { DeskMember, groupFiles, readTextPreview } from "./GroupDesk";
import { AssistantLibrary } from "./custombot/AssistantLibrary";
import type { Bot, Message } from "@/state/store";

vi.mock("./custombot/Dialog", () => ({ Dialog: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("./Avatar", () => ({ BotAvatar: () => null }));

it("keeps the latest source message for each bot attachment, even with identical display names", () => {
  const row = (id: string, path: string): Message => ({
    id, at: 1, kind: "text", role: "bot", text: "Attached",
    attachments: [{ kind: "file", path, mime: "text/plain", name: "same.txt" }],
  });
  expect(groupFiles([row("a", "one"), row("b", "two"), row("c", "one")]).map(r => r.messageId)).toEqual(["c", "b"]);
  expect(groupFiles([])).toEqual([]);
});
it("uses real composer tags, names and message IDs for a person's files and images", () => {
  const file = "C:\\test\\attachments\\aec14f5f-6ee9-4736-b96f-74c2b52bf36c.txt";
  const image = "/test/attachments/2ef70f3b-88c7-40d2-86d7-47ac090c2fac.png";
  const text = composeMessage("[outside](/etc/not-in-reply.txt)", [
    { id: "f", kind: "file", name: 'Report & "notes".txt', path: file, size: 10 },
    { id: "i", kind: "image", name: "头像.png", path: image, mime: "image/png", size: 12 },
  ]);
  const user: Message = { id: "upload", at: 10, kind: "text", role: "user", text };
  expect(groupFiles([user])).toEqual([
    { messageId: "upload", at: 10, image: false, file: { name: 'Report & "notes".txt', path: file, private: true } },
    { messageId: "upload", at: 10, image: true, file: { name: "头像.png", path: image, private: true } },
  ]);
  expect(groupFiles([{ ...user, id: "optimistic-test" }])).toEqual([]);
  expect(groupFiles([{ ...user, text: [
    "[local](/test/local.txt)", '<attached-file path="/test/local.txt" />',
    '<attached-image path="/test/image.png" />', "", "~~~", text, "~~~",
  ].join("\n") }])).toEqual([]);
});
it("limits previews by bytes, handles multibyte boundaries, and rejects binary data", async () => {
  const prefix = "x".repeat(65535);
  expect(await readTextPreview(new Response(prefix + "界"))).toEqual({ text: prefix, clipped: true });
  expect(await readTextPreview(new Response("地图"))).toEqual({ text: "地图", clipped: false });
  await expect(readTextPreview(new Response("hello\0"))).rejects.toThrow();
});
it("keeps portrait, name, role and lead badge in separate member slots", () => {
  const bot = { id: "a", name: "Ada", title: "Research" } as Bot;
  const row = (lead: boolean, title: string) => renderToStaticMarkup(h(DeskMember, {
    bot: { ...bot, title }, lead, onOpen: vi.fn(),
  }));
  const lead = row(true, "Research");
  expect(lead).toContain('class="desk-member-avatar"></span><span class="desk-member-identity">');
  expect(lead).toContain("<strong>Ada</strong>");
  expect(lead).toContain('title="Research"');
  expect(lead).toContain('class="desk-lead"');
  expect(lead).not.toContain('class="desk-row"');
  expect(row(false, "Ada")).not.toContain("<small");
});

it("shows chat and edit actions, excluding archived assistants and unavailable creation", () => {
  const html = renderToStaticMarkup(h(AssistantLibrary, {
    bots: [{ id:"a", name:"Alice" }, { id:"b", name:"Hidden", hidden:true }] as Bot[],
    onClose: vi.fn(), onPick: vi.fn(),
  }));
  expect(html).toContain("Alice");
  expect(html).not.toContain("Hidden");
  expect(html.match(/<button /g)).toHaveLength(2);
});
