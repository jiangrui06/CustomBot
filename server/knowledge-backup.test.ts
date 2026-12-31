import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { afterEach, expect, it } from "vitest";
import { KnowledgeStore } from "./knowledge.ts";
import { createWorkspaceBackup, stageWorkspaceBackup, commitPendingWorkspaceRestore, applyPendingWorkspaceRestore } from "./workspace-backup.ts";
const roots: string[] = [];
function directory() { const root = mkdtempSync(join(tmpdir(), "knowledge-backup-")); roots.push(root); return root; }
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });
it("restores knowledge content, bindings, history, disabled documents and recycle-bin memory from a real encrypted snapshot", async () => {
  const source = directory(), target = directory(), file = join(source, "custombot-knowledge.db");
  const store = new KnowledgeStore(file);
  const library = store.create("验收資料 Library"), doc = store.import(library, "guide.md", "before");
  store.bind("bot:acceptance", [library]); store.updateDocument(doc, "after", "before");
  const disabled = store.import(library, "disabled.md", "disabled"), deleted = store.import(library, "deleted.md", "deleted");
  store.lifecycle("documents", disabled, "disable"); store.deleteDocument(deleted);
  store.archive("acceptance", "memory/item.md", "archived memory", "deleted");
  const deletedMarker = "not in future exports-343117";
  store.archive("removed", "memory/item.md", deletedMarker.repeat(2200), "disabled");
  store.bind("bot:removed", [library]);
  store.beginBotDeletion("removed");
  store.finishBotDeletion("removed", true);
  store.close();
  // Keep committed data in the WAL: copying only the main file would lose this row.
  const writer = new DatabaseSync(file); writer.exec("PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0");
  writer.prepare("UPDATE documents SET text=? WHERE id=?").run("after WAL", doc);
  try {
    const exported = await createWorkspaceBackup(source, { password: "isolated test password", appVersion: "test" });
    const staged = await stageWorkspaceBackup(target, exported.path, { password: "isolated test password" });
    const manifest = JSON.parse(readFileSync(join(target, ".backups", staged.id, "staged", "manifest.json"), "utf8"));
    expect(manifest.entries.some((e: { path: string }) => /custombot-knowledge\.db-(wal|shm)$/.test(e.path))).toBe(false);
    commitPendingWorkspaceRestore(target, staged.id); expect(applyPendingWorkspaceRestore(target)).toMatchObject({ restored: true });
    expect(readFileSync(join(target, "custombot-knowledge.db")).includes(deletedMarker)).toBe(false);
    const restored = new KnowledgeStore(join(target, "custombot-knowledge.db"));
    try {
      expect(restored.document(doc)).toMatchObject({ text: "after WAL", libraryId: library });
      expect(restored.bound("bot:acceptance")).toEqual([library]); expect(restored.documentHistory(doc)).toHaveLength(1);
      expect(restored.documentHistory(doc)[0]).toMatchObject({ canRevert: 0 });
      expect(restored.documents(library, true)).toEqual(expect.arrayContaining([expect.objectContaining({ id: disabled, disabled: 1 }), expect.objectContaining({ id: deleted, deleted: expect.any(Number) })]));
      expect(restored.archives("acceptance")[0]).toMatchObject({ text: "archived memory", state: "deleted" });
      expect(restored.archives("removed")).toEqual([]);
      expect(restored.bound("bot:removed")).toEqual([]);
      restored.lifecycle("documents", deleted, "restore"); expect(restored.document(deleted)).toMatchObject({ text: "deleted" });
    } finally { restored.close(); }
  } finally { writer.close(); }
}, 60000);

it("restores private drafts and creation receipts without publishing the draft or repeating an import", async () => {
  const source = directory(), target = directory(), db = "custombot-knowledge.db";
  const password = "isolated knowledge restore test";
  const store = new KnowledgeStore(join(source, db));
  const libraryKey = randomUUID(), documentKey = randomUUID(), revision = randomUUID();
  const library = store.submit(libraryKey, { name: "Library" }).id;
  const body = { libraryId: library, name: "draft.md", text: "published document" };
  const doc = store.submit(documentKey, body).id;
  const text = "unpublished private revision";
  try {
    store.writeDraft(doc, { revision, expectedRevision: null, text, original: body.text });
    const exported = await createWorkspaceBackup(source, { password, appVersion: "test" });
    const staged = await stageWorkspaceBackup(target, exported.path, { password });
    commitPendingWorkspaceRestore(target, staged.id);
    expect(applyPendingWorkspaceRestore(target)).toMatchObject({ restored: true });
  } finally { store.close(); }
  const reopened = new KnowledgeStore(join(target, db));
  try {
    expect(reopened.submit(libraryKey, { name: "Library" })).toEqual({ id: library, replayed: true });
    expect(reopened.submit(documentKey, body)).toEqual({ id: doc, replayed: true });
    expect(reopened.documents(library)).toHaveLength(1);
    expect(reopened.document(doc)).toMatchObject({ text: body.text });
    expect(reopened.document(doc)).not.toHaveProperty("draft");
    expect(reopened.editorDocument(doc)?.draft).toMatchObject({ text, revision, original: body.text });
    expect(reopened.documentHistory(doc)).toHaveLength(0);
    reopened.publishDraft(doc, text, body.text, revision);
    expect(reopened.document(doc)).toMatchObject({ text });
    expect(reopened.editorDocument(doc)?.draft.text).toBeNull();
    expect(reopened.documentHistory(doc)).toHaveLength(1);
  } finally { reopened.close(); }
}, 60000);
