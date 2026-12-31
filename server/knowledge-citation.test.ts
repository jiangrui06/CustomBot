import { expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { cjkSearchText } from "./cjk-search.ts";
import { KnowledgeStore } from "./knowledge.ts";
import { messageReferencesFile, messageFileTargets } from "./message-file.ts";

it("never offers a citation as an authorized local file even through a link definition", () => {
  const path = "/api/custombot/knowledge/documents/doc-1";
  const text = "[document][1] [file](/tmp/item.md)\n\n[1]: " + path + "#p=1-5-0123456789abcdef";
  expect(messageFileTargets(text)).toEqual(["/tmp/item.md"]);
  expect(messageReferencesFile(text, path)).toBe(false);
});

it("points to a real matching passage, preserves Unicode offsets and refuses to highlight changed text", () => {
  const db = new KnowledgeStore(":memory:");
  try {
    const lib = db.create("Library");
    const text = "🍊 first\r\n" + "开头说明 ".repeat(260) + "\r\n\r\n这是实际检索段落，颜色为青瓷绿。\r\n" + "尾声 ".repeat(140);
    const id = db.import(lib, "设计[定稿].md", text);
    db.bind("bot:one", [lib]);
    const context = db.context("bot:one", "青瓷绿");
    const anchor = context.match(/#p=([\w-]+)/)?.[1];
    expect(anchor).toBeTruthy();
    expect(context).toContain("[设计&#91;定稿&#93;.md]");
    expect(context).toContain("/api/custombot/knowledge/documents/" + id);
    const read = () => db.citation(id, anchor);
    const source = read()!;
    expect(source.name).toBe("设计[定稿].md");
    expect(source.libraryName).toBe("Library");
    expect(source.text.slice(source.passage!.start, source.passage!.end)).toBe("这是实际检索段落，颜色为青瓷绿。");
    expect(context).not.toContain("\u0001");
    expect(db.search("bot:one", "青瓷绿")[0]?.text).not.toContain("\u0001");
    expect(db.citation(id)?.passage).toBeNull();
    db.updateDocument(id, text.replace("青瓷绿", "琥珀色"), text);
    expect(read()?.passage).toBeNull();
    db.lifecycle("libraries", lib, "delete");
    expect(read()).toBeUndefined();
    db.lifecycle("libraries", lib, "restore");
    db.deleteDocument(id);
    expect(read()).toBeUndefined();
  } finally { db.close(); }
});

it.each([
  ["before", "![photo](DATA:image/png;base64,IMAGE)\r\n订货码为JK123。"],
  ["after", "订货码为JK123。\n![photo](data:image/webp;base64,IMAGE)"],
  ["inline", "🍊\u200b ![photo](data:image/jpeg;base64,IMAGE) 订货码为JK123。"],
])("excludes multi-token image payloads %s the hit before ranking or taking a snippet", (_, template) => {
  const db = new KnowledgeStore(":memory:");
  try {
    const lib = db.create("Library"), scope = "bot:one";
    const marker = "A9xC+Z7/lzqQ", text = template.replace("IMAGE", marker.repeat(1100));
    const id = db.import(lib, "photo.md", text);
    db.bind(scope, [lib]);
    const hit = db.search(scope, "订货码")[0]!;
    expect(hit.text).toContain("订货码为JK123。");
    expect(hit.text).not.toContain("A9xC");
    const context = db.context(scope, "订货码");
    expect(context).not.toContain("lzqQ");
    expect(db.search(scope, "A9xC")).toEqual([]);
    const anchor = context.match(/#p=([\w-]+)/)?.[1];
    const source = db.citation(id, anchor)!;
    expect(source.text).toBe(text);
    expect(source.text.slice(source.passage!.start, source.passage!.end)).toContain("订货码为JK123。");
    const edited = "A9xC is a valid label outside the image.\n" + text;
    db.updateDocument(id, edited, text);
    expect(db.search(scope, "A9xC")[0]?.text).toContain("A9xC is a valid label");
    expect(db.search(scope, "lzqQ")).toEqual([]);
  } finally { db.close(); }
});

it("repairs old image search projections once without changing saved text, history or other rows", () => {
  const dir = mkdtempSync(join(tmpdir(), "knowledge-migration-"));
  const file = join(dir, "knowledge.db");
  const text = "![x](data:image/png;base64," + "A9xC+Z7/lzqQ".repeat(1100) + ")\n库存为JK123。";
  try {
    const original = new KnowledgeStore(file);
    const lib = original.create("Library"), scope = "bot:one";
    const id = original.import(lib, "legacy.md", text);
    original.import(lib, "plain.md", "plain text about a data image");
    original.bind(scope, [lib]);
    original.close();
    const writer = new DatabaseSync(file);
    try {
      writer.prepare("UPDATE documents SET search_text=? WHERE id=?").run(cjkSearchText(text), id);
      writer.exec("CREATE TRIGGER preserve_plain BEFORE UPDATE ON documents WHEN old.name='plain.md' BEGIN SELECT RAISE(ABORT, 'unexpected rewrite'); END");
      for (let i = 0; i < 2; i++) {
        const db = new KnowledgeStore(file);
        try {
          expect(db.search(scope, "A9xC")).toEqual([]);
          expect(db.context(scope, "库存")).toContain("库存为JK123。");
          expect(db.document(id)?.text).toBe(text);
          expect(db.documentHistory(id)).toEqual([]);
          writer.exec("INSERT INTO knowledge_fts(knowledge_fts, rank) VALUES ('integrity-check', 1)");
        } finally { db.close(); }
        if (!i) writer.exec("CREATE TRIGGER preserve_all BEFORE UPDATE ON documents BEGIN SELECT RAISE(ABORT, 'already repaired'); END");
      }
    } finally { writer.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

it.each([
  ["pasted separator", "粘贴\u200b内容\n"],
  ["image", "![示意图](data:image/png;base64," + "ABCD".repeat(550) + ")\n"],
  ["long word", "背景\n" + "a".repeat(2100) + "\n"],
  ["spaces", "段落" + " ".repeat(2000) + "\n"],
  ["supplementary code points", "## 标题\n" + "🌍".repeat(951)],
  ["user control character", "\u0001不要引用这一行\n"],
  ["literal ellipsis and punctuation", " … 第一行 … \n"],
  ["long zero-width prefix", "📱\u200b".repeat(700) + "\r\n"],
  ["long zero-width line", "🌎\u200b\u200b\u200b".repeat(850)],
  ["zero-width inside line", "前\u200b缀是"],
])("keeps the actual hit in a bounded excerpt and checks it against the original source with %s", (_, prefix) => {
  const db = new KnowledgeStore(":memory:");
  try {
    const lib = db.create("Library"), scope = "bot:one";
    const body = prefix + "主色是青瓷绿。\n" + "🍊".repeat(1100);
    const id = db.import(lib, "稿.md", body);
    db.bind(scope, [lib]);
    const result = db.search(scope, "青瓷绿")[0]!;
    expect(result.text).toContain("青瓷绿");
    expect(result.text.length).toBeLessThanOrEqual(1800);
    expect(Buffer.from(result.text).toString()).toBe(result.text);
    expect(result.text).not.toContain("ABCD".repeat(32));
    const prompt = db.context(scope, "青瓷绿");
    expect(prompt).toContain(result.text);
    const anchor = prompt.match(/#p=([\w-]+)/)?.[1];
    expect(anchor).toBeTruthy();
    const { text, passage } = db.citation(id, anchor)!;
    expect(text).toBe(body);
    expect(passage).toBeTruthy();
    const quote = text.slice(passage!.start, passage!.end);
    expect(quote).toContain("青瓷绿");
    expect(Buffer.from(quote).toString()).toBe(quote);
    db.updateDocument(id, body.replace("青瓷绿", "淡蓝色"), body);
    expect(db.citation(id, anchor)?.passage).toBeNull();
  } finally { db.close(); }
});
