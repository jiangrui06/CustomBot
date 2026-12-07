import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { KnowledgeStore } from "./knowledge.ts";

const opened: Array<{ store: KnowledgeStore; dir: string }> = [];
function fixture() { const dir = mkdtempSync(join(tmpdir(), "custombot-knowledge-")); const store = new KnowledgeStore(join(dir, "knowledge.db")); opened.push({ store, dir }); return store; }
afterEach(() => { for (const { store, dir } of opened.splice(0)) { store.close(); rmSync(dir, { recursive: true, force: true }); } });
describe("project knowledge", () => {
  it("tracks edits and imports, supports undo, and protects newer content and other documents", () => {
    const store = fixture(), library = store.create("History");
    const doc = store.import(library, "note.md", "before"), other = store.import(library, "other.md", "other");
    store.import(library, "note.md", "after");
    const entry = store.documentHistory(doc)[0]!;
    expect(entry).toMatchObject({ beforeText: "before", canRevert: 1 });
    expect(() => store.revertDocument(other, String(entry.id), "after")).toThrow();
    store.updateDocument(doc, "later", "after");
    expect(() => store.revertDocument(doc, String(entry.id), "after")).toThrow();
    expect(() => store.revertDocument(doc, String(entry.id), "later")).toThrow();
    const latest = store.documentHistory(doc)[0]!;
    expect(store.revertDocument(doc, String(latest.id), "later")).toMatchObject({ text: "after" });
    for (let i = 0; i < 25; i++) store.import(library, "note.md", `revision ${i}`);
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
    expect(store.import(id, "spec.txt", "uniqueafter changed code")).toBe(doc);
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
