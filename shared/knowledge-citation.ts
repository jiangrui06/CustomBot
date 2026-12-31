/** This namespace belongs to the local knowledge reader. It is never a filesystem path. */
export const KNOWLEDGE_DOCUMENTS = "/api/custombot/knowledge/documents/";
export const isKnowledgePath = (url: string) => url.startsWith(KNOWLEDGE_DOCUMENTS);
export const PASSAGE_FORMAT = /^(\d{1,6})-(\d{1,4})-([a-f0-9]{16})$/;

export function parseKnowledgeCitation(url: string) {
  if (!isKnowledgePath(url)) return null;
  const parts = url.slice(KNOWLEDGE_DOCUMENTS.length).split("#p=");
  const [id, passage] = parts;
  if (parts.length > 2 || !id || !/^[\w-]{1,128}$/.test(id)) return null;
  if (passage !== undefined && !PASSAGE_FORMAT.test(passage)) return null;
  return { id, passage };
}

export interface KnowledgeSource {
  id: string;
  name: string;
  libraryName: string;
  text: string;
  passage: { start: number; end: number } | null;
}
