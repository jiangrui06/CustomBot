import { forceSimulation, forceManyBody, forceLink, forceCollide, forceX, forceY } from 'd3-force';
export type GraphDocument = { id: string; name: string; text: string };
export function documentLinks(docs: GraphDocument[]) {
  const links: { source: string; target: string }[] = [];
  const seen = new Set<string>();
  for (const doc of docs) {
    const text = doc.text.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`/g, '');
    const targets = [...text.matchAll(/\[\[([^\]|#]+)(?:[^\]]*)\]\]|\[[^\]]*\]\(([^)\s]+)(?:\s+[^)]*)?\)/g)];
    for (const match of targets) {
      let name = (match[1] ?? match[2] ?? '').split('#')[0]!;
      try { name = decodeURIComponent(name); } catch { continue; }
      name = name.replace(/^\.\//, '');
      if (/^[a-z][a-z0-9+.-]*:/i.test(name) || name.startsWith('//')) continue;
      const segments = [...doc.name.split('/').slice(0,-1), ...name.split('/')];
      const resolved: string[] = [];
      for (const part of segments) { if(part==='..') resolved.pop(); else if(part && part!=='.') resolved.push(part); }
      const relative = docs.filter(item => item.name === resolved.join('/'));
      const exact = relative.length ? relative : docs.filter(item => item.name === name);
      const candidates = exact.length ? exact : docs.filter(item => item.name.replace(/\.(md|markdown|txt)$/i, '') === name || item.name.split('/').pop()!.replace(/\.(md|markdown|txt)$/i, '') === name);
      if (candidates.length !== 1 || candidates[0]!.id === doc.id) continue;
      const target = candidates[0]!.id;
      const key = [doc.id, target].sort().join(':');
      if (!seen.has(key)) { seen.add(key); links.push({ source: doc.id, target }); }
    }
  }
  return links;
}
export function graphLayout(docs: GraphDocument[]) {
  const nodes = docs.map(doc => ({ id: doc.id, x: 0, y: 0 }));
  // Let D3 initialize its deterministic phyllotaxis positions.
  const initialized = nodes.map(({ id }) => ({ id, x: NaN, y: NaN }));
  const links = documentLinks(docs);
  const simulation = forceSimulation(initialized).stop()
    .force('charge', forceManyBody().strength(-180))
    .force('link', forceLink(links.map(link => ({ ...link }))).id(node => (node as {id:string}).id).distance(85))
    .force('collide', forceCollide(30)).force('x', forceX()).force('y', forceY());
  simulation.tick(180);
  const extent = Math.max(180, ...initialized.flatMap(node => [Math.abs(node.x), Math.abs(node.y) * 1.5]));
  return { nodes: initialized.map(node => ({ ...node, x: 350 + node.x * 290 / extent, y: 225 + node.y * 290 / extent })), links };
}

/** Compact graph labels; full paths remain in accessible names and tooltips. */
export function graphLabel(name: string) {
  const leaf = name.replace(/\\/g, '/').split('/').pop()!.replace(/\.(md|markdown|txt)$/i, '');
  const chars = Array.from(leaf);
  return chars.length > 18 ? chars.slice(0, 17).join('') + '…' : leaf;
}
