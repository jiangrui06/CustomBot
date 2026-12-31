/** The graph is an overview. The document list and reader are not capped. */
export const GRAPH_LIMIT = 150;
export type GraphNode = { id: string; name: string; tag?: string };
export type GraphLink = { source: string; target: string };
export type GraphData = { nodes: GraphNode[]; links: GraphLink[] };
export type GraphSource = GraphNode & { targets: string[] };

/** Store unresolved names, not destinations. Renames, later imports, trash and duplicate
 * stems can change the correct destination without any edit to the source document. */
export function graphReferences(text: string): Pick<GraphSource, "tag" | "targets"> {
  const body = text.replace(/\x60\x60\x60[\s\S]*?\x60\x60\x60|~~~[\s\S]*?~~~|\x60[^\x60\n]*\x60/g, "");
  const tag = body.match(/(?:^|\s)(#[\p{L}][\p{L}\p{N}_-]{0,127})(?![\p{L}\p{N}_-])/u)?.[1];
  const targets = new Set<string>();
  const pattern = /\[\[([^[\]|#]+)(?:[|#][^[\]]*)?\]\]|\[[^[\]]*\]\(([^)\s]+)(?:\s+[^)]*)?\)/g;
  for (const match of body.matchAll(pattern)) {
    let name = (match[1] ?? match[2] ?? "").split("#")[0]!;
    try { name = decodeURIComponent(name); } catch { continue; }
    name = name.replace(/^\.\//, "");
    if (!name || /^[a-z][a-z0-9+.-]*:/i.test(name) || name.startsWith("//")) continue;
    targets.add(name);
  }
  return { ...(tag && { tag }), targets: [...targets] };
}

type Lookup = Map<string, string | null>;
function register(index: Lookup, key: string, id: string) {
  // null means ambiguous. An exact ambiguous match cannot fall through to a stem.
  if (!index.has(key)) index.set(key, id);
  else if (index.get(key) !== id) index.set(key, null);
}

function relativeName(folder: string[], name: string) {
  const parts = [...folder];
  for (const part of name.split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return parts.join("/");
}

/** Only visible documents can receive edges. A name outside the view can
 * still make a visible stem ambiguous or take precedence as an exact match. */
export function resolveGraph(sources: GraphSource[], hiddenNames: Iterable<string> = []): GraphData {
  const exact: Lookup = new Map(), stems: Lookup = new Map();
  const relativeCandidates = new Set<string>();
  const index = (name: string, id: string | null) => {
    const stem = name.replace(/\.(md|markdown|txt)$/i, "");
    const basename = stem.split("/").pop()!;
    if (id !== null) {
      register(exact, name, id);
      register(stems, stem, id);
      register(stems, basename, id);
    } else {
      // Retain only collisions, so lookup memory stays bounded by the visible set.
      if (exact.has(name) || stems.has(name) || relativeCandidates.has(name)) exact.set(name, null);
      if (stems.has(stem)) stems.set(stem, null);
      if (stems.has(basename)) stems.set(basename, null);
    }
  };
  for (const doc of sources) index(doc.name, doc.id);
  // A hidden sibling must still take precedence over a visible root file.
  for (const { name, targets } of sources) {
    if (!name.includes("/")) continue;
    const folder = name.split("/").slice(0, -1);
    for (const ref of targets) {
      if (exact.has(ref) || stems.has(ref)) relativeCandidates.add(relativeName(folder, ref));
    }
  }
  for (const name of hiddenNames) index(name, null);
  const nodes: GraphNode[] = [], links: GraphLink[] = [];
  for (const { id, name, tag, targets } of sources) {
    nodes.push({ id, name, ...(tag && { tag }) });
    const folder = name.split("/").slice(0, -1);
    const seen = new Set<string>();
    for (const ref of targets) {
      const relative = relativeName(folder, ref);
      const target = exact.has(relative) ? exact.get(relative) : exact.has(ref) ? exact.get(ref) : stems.get(ref);
      if (!target || target === id || seen.has(target)) continue;
      seen.add(target);
      links.push({source: id, target});
    }
  }
  return { nodes, links };
}
