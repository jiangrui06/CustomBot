import type { DatabaseSync } from "node:sqlite";
import { setImmediate } from "node:timers/promises";
import { GRAPH_LIMIT, graphReferences, resolveGraph, type GraphData } from "../shared/knowledge-graph.ts";

export function ensureGraphIndex(db: DatabaseSync) {
  db.exec(`
    CREATE INDEX IF NOT EXISTS knowledge_documents_by_library ON documents(library_id,deleted,name);
    CREATE TABLE IF NOT EXISTS knowledge_graph_sources(
      document_id TEXT PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
      tag TEXT, targets TEXT NOT NULL, characters INTEGER NOT NULL
    );
    CREATE TRIGGER IF NOT EXISTS knowledge_graph_changed AFTER UPDATE OF text ON documents
    WHEN OLD.text IS NOT NEW.text BEGIN
      DELETE FROM knowledge_graph_sources WHERE document_id=NEW.id;
    END;
  `);
}

/** Normal writes run in the document savepoint, so a failed edit never leaves stale edges. */
export function indexGraphDocument(db: DatabaseSync, id: string, text: string) {
  const { tag, targets } = graphReferences(text);
  db.prepare(`INSERT INTO knowledge_graph_sources(document_id,tag,targets,characters)
    SELECT id,?,?,length(text) FROM documents WHERE id=?
    ON CONFLICT(document_id) DO UPDATE SET tag=excluded.tag,targets=excluded.targets,characters=excluded.characters`)
    .run(tag ?? null, JSON.stringify(targets), id);
}

type Entry = { id: string; name: string; tag: string | null; targets: string | null };

export async function readKnowledgeGraph(db: DatabaseSync, libraryId: string): Promise<GraphData | null> {
  const library = db.prepare("SELECT 1 FROM libraries WHERE id=? AND deleted=0");
  const overview = db.prepare(`SELECT d.id,d.name,g.tag,g.targets
    FROM documents d LEFT JOIN knowledge_graph_sources g ON d.id=g.document_id
    WHERE d.library_id=? AND d.deleted=0 ORDER BY d.name,d.rowid LIMIT ?`);
  // The covering name index keeps this pass independent of document bodies,
  // graph target lists and the backfill of older documents.
  function* hiddenNames() {
    const names = db.prepare(`SELECT name FROM documents WHERE library_id=? AND deleted=0
      ORDER BY name,rowid LIMIT -1 OFFSET ?`);
    for (const row of names.iterate(libraryId, GRAPH_LIMIT)) yield String(row.name);
  }
  // A pre-index backup or an edit made by an older client may have no index row.
  // Backfill only the visible documents. Yield between small batches without holding
  // SQLite locks, then reread the current window in case of a rename, edit or delete.
  for (;;) {
    // Use the same snapshot for both sides of the cutoff, releasing it before backfill.
    let missing: Entry[];
    db.exec("SAVEPOINT graph_snapshot");
    try {
      if (!library.get(libraryId)) return null;
      const rows = overview.all(libraryId, GRAPH_LIMIT) as unknown as Entry[];
      missing = rows.filter(row => row.targets === null);
      if (!missing.length) {
        return resolveGraph(rows.map(({ id, name, tag, targets }) => ({
          id, name, tag: tag ?? undefined, targets: JSON.parse(targets!) as string[],
        })), rows.length === GRAPH_LIMIT ? hiddenNames() : []);
      }
    } finally {
      db.exec("RELEASE graph_snapshot");
    }
    const pending = db.prepare(`SELECT text FROM documents d WHERE id=? AND library_id=? AND deleted=0
      AND NOT EXISTS (SELECT 1 FROM knowledge_graph_sources g WHERE g.document_id=d.id)`);
    for (let i = 0; i < missing.length; i += 4) {
      if (i) await setImmediate();
      if (!library.get(libraryId)) return null;
      db.exec("SAVEPOINT graph_backfill");
      try {
        for (const row of missing.slice(i, i + 4)) {
          const doc = pending.get(row.id, libraryId);
          if (doc) indexGraphDocument(db, row.id, String(doc.text));
        }
        db.exec("RELEASE graph_backfill");
      } catch (error) {
        db.exec("ROLLBACK TO graph_backfill; RELEASE graph_backfill");
        throw error;
      }
    }
  }
}
