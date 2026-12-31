import { createHash } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { KNOWLEDGE_DOCUMENTS, PASSAGE_FORMAT, type KnowledgeSource } from "../shared/knowledge-citation.ts";
import { cjkSearchText, SEARCH_MARK, withoutSearchMarks } from "./cjk-search.ts";
import type { KnowledgeHit } from "./knowledge.ts";

// A short revision check for highlighting, never an access token. Keep the passage itself out of URLs.
const fingerprint = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 16);

const EXCERPT_LIMIT = 1800;

// Base64 can span many FTS tokens. Mask the complete URI before indexing so
// snippet() cannot start inside it, preserving UTF-16 offsets into the source.
function maskImages(text: string) {
  return text.replace(/\bdata:image\/[^\s)"'<>]+/gi, value => " ".repeat(value.length));
}

export function knowledgeSearchText(source: string) {
  const masked = maskImages(source);
  return cjkSearchText(masked) ?? (source === masked ? null : masked);
}

/** A snippet is bounded in FTS tokens. Even one of those can be larger
 * than the whole prompt allowance. Keep the match inside the text window. */
export function knowledgeExcerpt(snippet: string, marker: string) {
  const marked = withoutSearchMarks(snippet);
  const matched = marked.indexOf(marker);
  const full = marked.replaceAll(marker, "");
  const { from, to } = excerptRange(full, matched);
  const clean = full.slice(from, to);
  return { clean, hitAt: matched - from, text: clean.trim() };
}

function excerptRange(text: string, hit: number) {
  const start = Math.max(0, Math.min(hit - EXCERPT_LIMIT / 2, text.length - EXCERPT_LIMIT));
  const end = Math.min(start + EXCERPT_LIMIT, text.length);
  const low = (offset: number) => text.charCodeAt(offset) >= 0xdc00 && text.charCodeAt(offset) <= 0xdfff;
  return { from: low(start) ? start + 1 : start, to: low(end) ? end - 1 : end };
}

// FTS removes U+200B from excerpts. If the user pasted one in the document,
// translate offsets back to that document, including its original separators.
function originalLine(source: string, clean: string, start: number, hitAt: number, end: number) {
  const masked = maskImages(source);
  const at = withoutSearchMarks(masked).indexOf(clean);
  if (at < 0) return;
  let offset = 0;
  const advance = (length: number) => {
    while (length > 0 && offset < source.length) {
      if (masked[offset++] !== SEARCH_MARK) length--;
    }
  };
  advance(at + start);
  while (masked[offset] === SEARCH_MARK) offset++;
  const from = offset;
  advance(hitAt - start);
  while (masked[offset] === SEARCH_MARK) offset++;
  const hit = offset - from;
  advance(end - hitAt);
  const raw = source.slice(from, offset);
  const window = excerptRange(raw, hit);
  return { position: Array.from(source.slice(0, from + window.from)).length + 1, line: raw.slice(window.from, window.to) };
}

export function citationFormatter(db: DatabaseSync) {
  const locate = db.prepare("SELECT instr(text, ?) AS position FROM documents WHERE id=? AND deleted=0");
  const original = db.prepare("SELECT text FROM documents WHERE id=? AND deleted=0");
  return (hit: KnowledgeHit & { clean: string; hitAt: number }) => {
    const { text, clean, hitAt } = hit;
    let fragment = "";
    if (clean && hitAt >= 0) {
      const start = clean.lastIndexOf("\n", hitAt) + 1;
      const end = clean.indexOf("\n", hitAt);
      const line = clean.slice(start, end < 0 ? undefined : end).trimEnd();
      const at = Number(locate.get(clean, hit.id)?.position);
      const passage = at > 0
        ? { position: at + Array.from(clean.slice(0, start)).length, line }
        : originalLine(String(original.get(hit.id)?.text ?? ""), clean, start, hitAt, start + line.length);
      if (passage?.line && passage.line.length <= EXCERPT_LIMIT) {
        fragment = `#p=${passage.position}-${passage.line.length}-${fingerprint(passage.line)}`;
      }
    }
    // Backslash-escaped square brackets are display-math delimiters in chat.
    // Markdown character references round-trip filenames without creating math, HTML or nested links.
    const title = hit.name.replace(/[\r\n]/g, " ").replace(/[&\\[\]_*`<>~$|]/g, c => "&#" + c.charCodeAt(0) + ";");
    return `Source: [${title}](${KNOWLEDGE_DOCUMENTS}${hit.id}${fragment})\n${text}`;
  };
}

function passageRange(text: string, anchor?: string) {
  const match = anchor && PASSAGE_FORMAT.exec(anchor);
  if (!match) return null;
  const position = Number(match[1]), length = Number(match[2]);
  if (!position || !length || length > EXCERPT_LIMIT || position > text.length) return null;
  // SQLite instr counts code points from 1. DOM string offsets are UTF-16 units from 0.
  let start = 0;
  for (let i = 1; i < position && start < text.length; i++) start += text.codePointAt(start)! > 0xffff ? 2 : 1;
  const end = start + length;
  if (end > text.length || fingerprint(text.slice(start, end)) !== match[3]) return null;
  return { start, end };
}

export function readCitation(db: DatabaseSync, id: string, anchor?: string): KnowledgeSource | undefined {
  const row = db.prepare(`SELECT d.id,d.name,d.text,l.name AS libraryName FROM documents d
    JOIN libraries l ON l.id=d.library_id WHERE d.id=? AND d.deleted=0 AND l.deleted=0`)
    .get(id) as Omit<KnowledgeSource, "passage"> | undefined;
  return row && { ...row, passage: passageRange(row.text, anchor) };
}
