import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/state/store";
import { readGoalSource } from "./GoalSource";

vi.mock("@/state/store", () => ({ api: vi.fn() }));
vi.mock("./AttachmentGallery", () => ({ MessageAttachmentGallery: () => null }));

describe("source of a goal receipt", () => {
  beforeEach(() => { vi.mocked(api).mockReset(); });

  it("requests only the matching source window and expands clipped output", async () => {
    const tool = { name: "Tests", clipped: true, output: "preview" };
    vi.mocked(api).mockResolvedValueOnce({ messages: [
      { id: "other", role: "bot", tool },
      { id: "id", role: "bot", tool },
    ] }).mockResolvedValueOnce({ output: "one test failed" });
    const source = await readGoalSource("thread", "id");
    expect(source.id).toBe("id");
    expect(source.tool?.output).toBe("one test failed");
    expect(api).toHaveBeenNthCalledWith(1, "/api/threads/thread/messages?around=id&limit=1");
    expect(api).toHaveBeenNthCalledWith(2, "/api/threads/thread/messages/id/tool");
  });

  it("keeps the exact file entry and never falls back to adjacent or user rows", async () => {
    const file = { id: "file", role: "bot", attachments: [{ kind: "file", name: "x.md" }] };
    vi.mocked(api).mockResolvedValueOnce({ messages: [file] });
    expect(await readGoalSource("thread", "file")).toEqual(file);
    vi.mocked(api).mockResolvedValueOnce({ messages: [file, { ...file, id: "other", role: "user" }] });
    await expect(readGoalSource("thread", "other")).rejects.toThrow("Missing goal evidence");
    expect(api).toHaveBeenCalledTimes(2);
  });
});
