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
  store.archive("acceptance", "memory/item.md", "archived memory", "deleted"); store.close();
  // Keep committed data in the WAL: copying only the main file would lose this row.
  const writer = new DatabaseSync(file); writer.exec("PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0");
  writer.prepare("UPDATE documents SET text=? WHERE id=?").run("after WAL", doc);
  try {
    const exported = await createWorkspaceBackup(source, { password: "isolated test password", appVersion: "test" });
    const staged = await stageWorkspaceBackup(target, exported.path, { password: "isolated test password" });
    const manifest = JSON.parse(readFileSync(join(target, ".backups", staged.id, "staged", "manifest.json"), "utf8"));
    expect(manifest.entries.some((e: { path: string }) => /custombot-knowledge\.db-(wal|shm)$/.test(e.path))).toBe(false);
    commitPendingWorkspaceRestore(target, staged.id); expect(applyPendingWorkspaceRestore(target)).toMatchObject({ restored: true });
    const restored = new KnowledgeStore(join(target, "custombot-knowledge.db"));
    try {
      expect(restored.document(doc)).toMatchObject({ text: "after WAL", libraryId: library });
      expect(restored.bound("bot:acceptance")).toEqual([library]); expect(restored.documentHistory(doc)).toHaveLength(1);
      expect(restored.documentHistory(doc)[0]).toMatchObject({ canRevert: 0 });
      expect(restored.documents(library, true)).toEqual(expect.arrayContaining([expect.objectContaining({ id: disabled, disabled: 1 }), expect.objectContaining({ id: deleted, deleted: expect.any(Number) })]));
      expect(restored.archives("acceptance")[0]).toMatchObject({ text: "archived memory", state: "deleted" });
      restored.lifecycle("documents", deleted, "restore"); expect(restored.document(deleted)).toMatchObject({ text: "deleted" });
    } finally { restored.close(); }
  } finally { writer.close(); }
}, 60000);
