import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { KnowledgeStore } from "./knowledge.ts";

const opened: Array<{ store: KnowledgeStore; dir: string }> = [];
function fixture() { const dir = mkdtempSync(join(tmpdir(), "custombot-knowledge-")); const store = new KnowledgeStore(join(dir, "knowledge.db")); opened.push({ store, dir }); return store; }
afterEach(() => { for (const { store, dir } of opened.splice(0)) { store.close(); rmSync(dir, { recursive: true, force: true }); } });
it("only completes recorded deletions after a restart and rolls back a partial cleanup", () => {
  const store = fixture();
  const file = join(opened[0]!.dir, "knowledge.db");
  const lib = store.create("共用资料");
  store.import(lib, "原文.txt", "共同知识");
  for (const id of ["gone", "live", "unknown"]) {
    store.bind(`bot:${id}`, [lib]);
    store.archive(id, "memory/notes.md", id, "deleted");
  }
  store.bind("group:gone", [lib]);
  store.beginBotDeletion("gone");
  store.beginBotDeletion("live");
  const writer = new DatabaseSync(file);
  try {
    writer.exec("CREATE TRIGGER fail BEFORE DELETE ON bindings BEGIN SELECT RAISE(ABORT, 'injected error'); END");
    expect(() => store.finishBotDeletion("gone", true)).toThrow("injected error");
    expect(store.archives("gone")).toHaveLength(1);
    expect(store.bound("bot:gone")).toEqual([lib]);
    expect(() => store.prepareBotCreation("gone")).toThrow();
    writer.exec("DROP TRIGGER fail");
  } finally { writer.close(); }
  const restarted = new KnowledgeStore(file);
  try {
    restarted.recoverBotDeletions(new Set(["live"]));
    expect(restarted.archives("gone")).toEqual([]);
    expect(restarted.bound("bot:gone")).toEqual([]);
    expect(restarted.bound("group:gone")).toEqual([lib]);
    expect(restarted.search("group:gone", "共同知识")).toHaveLength(1);
    for (const id of ["live", "unknown"]) {
      expect(restarted.archives(id)).toHaveLength(1);
      expect(restarted.bound(`bot:${id}`)).toEqual([lib]);
    }
    restarted.prepareBotCreation("gone");
    restarted.archive("gone", "memory/notes.md", "new data", "disabled");
    restarted.recoverBotDeletions(new Set());
    expect(restarted.archives("gone")[0]?.text).toBe("new data");
    expect(restarted.archives("live")).toHaveLength(1);
  } finally { restarted.close(); }
});
it("quarantines unmarked legacy rows on id reuse without losing the original records", () => {
  const store = fixture();
  const lib = store.create("原始资料");
  const id = store.archive("legacy", "memory/item.md", "旧记录", "disabled");
  store.bind("bot:legacy", [lib]);
  store.prepareBotCreation("legacy");
  expect(store.archives("legacy")).toEqual([]);
  expect(store.bound("bot:legacy")).toEqual([]);
  const db = new DatabaseSync(join(opened[0]!.dir, "knowledge.db"), { readOnly: true });
  try {
    const row = db.prepare("SELECT bot,text FROM memory_archive WHERE id=?").get(id)!;
    expect(row.bot).toMatch(/^orphan:.*:legacy$/);
    expect(row.text).toBe("旧记录");
    expect(store.bound(`bot:${row.bot}`)).toEqual([lib]);
  } finally { db.close(); }
});
describe("project knowledge", () => {
  it("tracks edits and imports, supports undo, and protects newer content and other documents", () => {
    const store = fixture(), library = store.create("History");
    const doc = store.import(library, "note.md", "before"), other = store.import(library, "other.md", "other");
    expect(() => store.import(library, "note.md", "after")).toThrow(/同名/);
    store.import(library, "note.md", "after", true);
    const entry = store.documentHistory(doc)[0]!;
    expect(entry).toMatchObject({ beforeText: "before", canRevert: 1 });
    expect(() => store.revertDocument(other, String(entry.id), "after")).toThrow();
    store.updateDocument(doc, "later", "after");
    expect(() => store.revertDocument(doc, String(entry.id), "after")).toThrow();
    expect(() => store.revertDocument(doc, String(entry.id), "later")).toThrow();
    const latest = store.documentHistory(doc)[0]!;
    expect(store.revertDocument(doc, String(latest.id), "later")).toMatchObject({ text: "after" });
    for (let i = 0; i < 25; i++) store.import(library, "note.md", `revision ${i}`, true);
    expect(store.documentHistory(doc)).toHaveLength(20);
    store.deleteDocument(doc); expect(store.documentHistory(doc)).toEqual([]);
    store.lifecycle("documents", doc, "restore"); expect(store.documentHistory(doc)).toHaveLength(20);
  });
  it("retrieves Chinese facts only inside the explicitly bound scope", () => {
    const store = fixture(); const id = store.create("项目资料");
    store.import(id, "产品说明.md", "海鸥项目的主题颜色是琥珀色，交付日期为十二月八日。");
    store.bind("group:site", [id]);
    expect(store.search("group:site", "主题颜色")[0]?.text).toContain("琥珀色");
    expect(store.search("group:other", "主题颜色")).toEqual([]);
    expect(store.search("bot:private", "主题颜色")).toEqual([]);
    expect(store.context("group:site", "主题颜色")).toContain("/api/custombot/knowledge/documents/");
  });
  it("updates the index and removes old contents and bindings transactionally", () => {
    const store = fixture(); const id = store.create("资料");
    const doc = store.import(id, "spec.txt", "uniquebefore launch code"); store.bind("bot:writer", [id]);
    expect(store.search("bot:writer", "uniquebefore")).toHaveLength(1);
    expect(store.import(id, "spec.txt", "uniqueafter changed code", true)).toBe(doc);
    expect(store.search("bot:writer", "uniquebefore")).toEqual([]);
    expect(store.search("bot:writer", "uniqueafter")).toHaveLength(1);
    expect(() => store.bind("bot:writer", ["missing"])).toThrow();
    expect(store.bound("bot:writer")).toEqual([id]);
    store.deleteDocument(doc); expect(store.search("bot:writer", "uniqueafter")).toEqual([]);
    store.remove(id); expect(store.bound("bot:writer")).toEqual([]);
  });
  it("rejects unsupported and oversized documents, treats punctuation as data", () => {
    const store = fixture(); const id = store.create("资料");
    expect(() => store.import(id, "../secret.txt", "text")).toThrow();
    expect(() => store.import(id, "file.pdf", "text")).toThrow();
    expect(() => store.import(id, "file.txt", "中".repeat(200000))).toThrow();
    expect(() => store.import(id, "file.txt", "\u0000")).toThrow();
    store.import(id, "name.txt", "alpha beta"); store.bind("bot:test", [id]);
    expect(() => store.search("bot:test", '" OR * NOT (alpha)')).not.toThrow();
    expect(store.search("bot:test", "...")).toEqual([]);
    expect(store.context("bot:test", "missingword")).toContain("No matching passages");
  });
});

it("loads history summaries without text and restricts revision details to their document", () => {
 const store=fixture(), lib=store.create("资料"), doc=store.import(lib,"历史.md","旧内容");
 store.updateDocument(doc,"新内容","旧内容");
 const entry=store.documentHistory(doc,true)[0]!;
 expect(entry).not.toHaveProperty("beforeText");
 expect(entry).toMatchObject({beforeCharacters:3,afterCharacters:3,canRevert:1});
 expect(store.documentRevision(doc,String(entry.id))).toMatchObject({beforeText:"旧内容",afterText:"新内容"});
 const other=store.import(lib,"其他.md","其他");
 expect(store.documentRevision(other,String(entry.id))).toBeUndefined();
 store.deleteDocument(doc);
 expect(store.documentRevision(doc,String(entry.id))).toBeUndefined();
});
it("edits the existing file, refreshes search and rejects stale/deleted/invalid writes",()=>{
 const store=fixture();const lib=store.create("记忆");const id=store.import(lib,"偏好.md","喜欢蓝色");store.bind("bot:test",[lib]);
 expect(store.updateDocument(id,"喜欢绿色","喜欢蓝色")).toMatchObject({id,text:"喜欢绿色"});
 expect(store.search("bot:test","绿色")).toHaveLength(1);
 expect(store.search("bot:test","蓝色")).toHaveLength(0);
 expect(()=>store.updateDocument(id,"覆盖","喜欢蓝色")).toThrow(/更新/);
 expect(()=>store.updateDocument(id,"","喜欢绿色")).toThrow();
 expect(()=>store.updateDocument(id,"中".repeat(200000),"喜欢绿色")).toThrow();
 store.deleteDocument(id);expect(()=>store.updateDocument(id,"再次写入","喜欢绿色")).toThrow(/删除/);
 expect(store.documents(lib)).toHaveLength(0);
});
it('soft deletes libraries/documents without losing bindings and filters disabled retrieval',()=>{
 const s=fixture(),lib=s.create('项目'),doc=s.import(lib,'主题.md','主题是蓝色');s.bind('bot:test',[lib]);
 s.lifecycle('documents',doc,'disable');expect(s.search('bot:test','蓝色')).toEqual([]);expect(s.document(doc)).toBeTruthy();
 s.lifecycle('documents',doc,'enable');expect(s.search('bot:test','蓝色')).toHaveLength(1);
 s.lifecycle('libraries',lib,'disable');expect(s.search('bot:test','蓝色')).toEqual([]);
 s.lifecycle('libraries',lib,'enable');s.deleteDocument(doc);expect(s.documents(lib)).toHaveLength(0);expect(s.documents(lib,true)).toHaveLength(1);
 s.lifecycle('documents',doc,'restore');s.remove(lib);expect(s.libraries()).toHaveLength(0);expect(s.libraries(true)).toHaveLength(1);expect(s.search('bot:test','蓝色')).toEqual([]);
 s.lifecycle('libraries',lib,'restore');expect(s.bound('bot:test')).toEqual([lib]);expect(s.search('bot:test','蓝色')).toHaveLength(1);
});
it('refuses restoration over a newer file and preserves disabled state',()=>{
 const s=fixture(),lib=s.create('资料'),old=s.import(lib,'偏好.md','旧内容');s.lifecycle('documents',old,'disable');s.deleteDocument(old);
 const fresh=s.import(lib,'偏好.md','新内容');expect(()=>s.import(lib,'偏好.md','覆盖',false)).toThrow(/同名/);expect(()=>s.lifecycle('documents',old,'restore')).toThrow(/同名/);
 s.rename('documents',fresh,'最新.md');s.lifecycle('documents',old,'restore');expect(s.documents(lib)).toEqual(expect.arrayContaining([expect.objectContaining({id:old,disabled:1})]));
 expect(()=>s.rename('documents',fresh,'../bad.md')).toThrow();expect(()=>s.rename('documents',fresh,'偏好.md')).toThrow();
});

describe("knowledge relationship index", () => {
  it("resolves late targets and ambiguity against the current library and tracks edit, revert and restore", async () => {
    const db = fixture(), library = db.create("target");
    const a = db.import(library, "a.md", "#start [[b]] [[later]] [[b]] private-only");
    db.import(db.create("separate"), "b.md", "foreign");
    expect((await db.graph(library))?.links).toEqual([]);
    const b = db.import(library, "b.md", "参考🦉");
    expect(db.documents(library)[1]).toMatchObject({id:b,characters:3});
    const edge = [{source: a, target: b}];
    const graph = await db.graph(library);
    expect(graph?.links).toEqual(edge);
    expect(graph?.nodes[0]).toMatchObject({id:a,name:"a.md",tag:"#start"});
    expect(JSON.stringify(graph)).not.toMatch(/private-only|later|foreign|references/);
    const other = db.import(library, "b.txt", "ambiguous");
    expect((await db.graph(library))?.links).toEqual([]);
    db.rename("documents", other, "different.txt");
    expect((await db.graph(library))?.links).toEqual(edge);
    db.deleteDocument(b);
    expect((await db.graph(library))?.links).toEqual([]);
    db.lifecycle("documents", b, "restore");
    expect((await db.graph(library))?.links).toEqual(edge);
    db.updateDocument(a, "new [[different]]", "#start [[b]] [[later]] [[b]] private-only");
    expect((await db.graph(library))?.links).toEqual([{source:a,target:other}]);
    db.revertDocument(a,String(db.documentHistory(a)[0]!.id),"new [[different]]");
    expect((await db.graph(library))?.links).toEqual(edge);
    db.remove(library);
    expect(await db.graph(library)).toBeNull();
  });

  it("backfills older libraries once, keeps the limit and invalidates changed sources only", async () => {
    const db = fixture(), library = db.create("old");
    const ids = Array.from({length:151}, (_, n) =>
      db.import(library, String(n).padStart(3, "0") + ".md", "body [[001]] [[150]]"));
    const writer = new DatabaseSync(join(opened[0]!.dir, "knowledge.db"));
    try {
      const count = () => writer.prepare("SELECT count(*) AS n FROM knowledge_graph_sources").get()?.n;
      expect(count()).toBe(151);
      writer.exec("DELETE FROM knowledge_graph_sources");
      const graph = await db.graph(library);
      expect(graph?.nodes).toHaveLength(150);
      expect(graph?.links).toHaveLength(149);
      expect(count()).toBe(150);
      writer.exec("CREATE TRIGGER unchanged BEFORE INSERT ON knowledge_graph_sources BEGIN SELECT RAISE(ABORT, 'unexpected rewrite'); END");
      expect(await db.graph(library)).toEqual(graph);
      expect(()=>db.updateDocument(ids[0]!, "new", "body [[001]] [[150]]")).toThrow("unexpected rewrite");
      expect(db.document(ids[0]!)).toMatchObject({text:"body [[001]] [[150]]"});
      writer.exec("DROP TRIGGER unchanged");
      writer.prepare("UPDATE documents SET text='no links' WHERE id=?").run(ids[0]!);
      expect(count()).toBe(149);
      expect(db.documents(library)[0]).toMatchObject({characters:8});
      expect((await db.graph(library))?.links).toHaveLength(148);
      expect(count()).toBe(150);
    } finally { writer.close(); }
  });
});

it("resolves visible graph references against all live names even across the view boundary", async () => {
  const db = fixture(), library = db.create("Boundary");
  const source = db.import(library, "000.md", "[[ZTarget]] [[ZTarget.md]] [[ZTarget.txt]]");
  const visible = db.import(library, "ZTarget.md", "one");
  const hidden = db.import(library, "ZTarget.txt", "two");
  const other = db.create("unrelated");
  db.import(other, "ZTarget.markdown", "not in this library");
  const fillers = Array.from({ length: 148 }, (_, i) => db.import(library, String(i + 1).padStart(3, "0") + ".txt", "other"));
  const edge = [{ source, target: visible }];
  const overview = await db.graph(library);
  expect(overview?.nodes).toHaveLength(150);
  expect(overview?.nodes.some(node => node.id === hidden)).toBe(false);
  expect(overview?.links).toEqual(edge);
  db.updateDocument(source, "[[ZTarget]]", "[[ZTarget]] [[ZTarget.md]] [[ZTarget.txt]]");
  expect((await db.graph(library))?.links).toEqual([]);
  db.deleteDocument(fillers[0]!);
  expect((await db.graph(library))?.links).toEqual([]);
  db.lifecycle("documents", fillers[0]!, "restore");
  db.deleteDocument(hidden);
  expect((await db.graph(library))?.links).toEqual(edge);
  db.lifecycle("documents", hidden, "restore");
  expect((await db.graph(library))?.links).toEqual([]);
  db.rename("documents", hidden, "ZZother.txt");
  expect((await db.graph(library))?.links).toEqual(edge);
});
