// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { ApiError } from "@/state/api";
import { KnowledgeDraft, type EditorDocument } from "./knowledge-draft";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/state/store", () => ({ api }));

function editor() {
  const doc: EditorDocument = {
    id: crypto.randomUUID(), name: "计划.md", text: "before",
    draft: { revision: crypto.randomUUID(), text: "published", original: "before" },
  };
  const draft = KnowledgeDraft.open(doc);
  const calls: Record<string,string>[] = [];
  let offline = false;
  let receipt = "";
  api.mockReset().mockImplementation(async (path: string, options: RequestInit) => {
    if (!options.body) {
      expect(path).toBe(`/api/custombot/knowledge/documents/${doc.id}?editor=1`);
      expect(options.cache).toBe("no-store");
      if (offline) throw new TypeError("offline");
      return { ...doc, text: "published", draft: { revision: receipt, text: null, original: null } };
    }
    const change = JSON.parse(String(options.body));
    calls.push(change);
    if (calls.length === 1) {
      receipt = change.publicationId;
      throw new TypeError("lost response");
    }
    if (path.endsWith("/draft")) {
      if (change.expectedRevision !== receipt) throw new ApiError("stale draft", 409);
      return { revision: change.revision };
    }
    throw new Error("unexpected second publish");
  });
  return { draft, calls, disconnect: (value: boolean) => { offline = value; },
    changeWindow: () => { receipt = crypto.randomUUID(); } };
}

it("confirms a missing publish response from its own cleared revision and rebases the following edit", async () => {
  const { draft, calls } = editor();
  expect((await draft.save("published")).text).toBe("published");
  expect(calls[0]!.publicationId).toMatch(/^[a-f0-9-]{36}$/i);
  expect(draft.text).toBeNull();
  await draft.write("next");
  expect(calls[1]).toMatchObject({ text: "next", expectedRevision: calls[0]!.publicationId, original: "published" });
});

it.each(["edit", "retry"])("checks a publication again after reconnect before %s", async action => {
  const { draft, calls, disconnect } = editor();
  disconnect(true);
  await expect(draft.save("published")).rejects.toThrow();
  expect(draft.text).toBe("published");
  disconnect(false);
  if (action === "retry") {
    expect((await draft.save("published")).text).toBe("published");
    expect(calls).toHaveLength(1);
  } else {
    await draft.write("next");
    expect(calls[1]).toMatchObject({ original: "published", expectedRevision: calls[0]!.publicationId });
  }
});

it("never adopts a different window's revision even when the published content matches", async () => {
  const { draft, calls, disconnect, changeWindow } = editor();
  disconnect(true);
  await expect(draft.save("published")).rejects.toThrow();
  disconnect(false);
  changeWindow();
  await expect(draft.write("my edits")).rejects.toMatchObject({ status: 409 });
  expect(draft.text).toBe("my edits");
  expect(draft.original).toBe("before");
  expect(calls[1]!.expectedRevision).toBe(calls[0]!.draftRevision);
  await draft.cancel();
});
