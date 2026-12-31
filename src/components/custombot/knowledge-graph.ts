import { forceSimulation, forceManyBody, forceLink, forceCollide, forceX, forceY } from 'd3-force';
import { graphReferences, resolveGraph, type GraphData, type GraphLink as Link } from '../../../shared/knowledge-graph';

export type GraphDocument = { id: string; name: string; text: string };
export function graphFromDocuments(docs: GraphDocument[], limit = docs.length) {
  // Like the library overview, parse only visible bodies but resolve against every name.
  function* hiddenNames() {
    for (let i = limit; i < docs.length; i++) yield docs[i]!.name;
  }
  return resolveGraph(docs.slice(0, limit).map(({ id, name, text }) => ({ id, name, ...graphReferences(text) })), hiddenNames());
}
export function documentLinks(docs: GraphDocument[]) {
  return graphFromDocuments(docs).links;
}
export function graphIndex(docs: GraphDocument[]) {
  return indexGraphData(graphFromDocuments(docs));
}

export function indexGraphData({ nodes: docs, links }: GraphData) {
  const incoming = new Map(docs.map(doc => [doc.id, [] as string[]]));
  const outgoing = new Map(docs.map(doc => [doc.id, [] as string[]]));
  for (const { source, target } of links) {
    incoming.get(target)!.push(source);
    outgoing.get(source)!.push(target);
  }
  const names = new Map(docs.map(doc => [doc.id, doc.name]));
  const groups = new Map<string, string[]>();
  const membership = new Map<string, string>();
  for (const doc of docs) {
    const tag = doc.tag;
    const folder = doc.name.split('/').slice(0, -1).join('/');
    // Use only direct links when choosing an untagged note's reference group.
    const targets = outgoing.get(doc.id)!;
    let hub = doc.id;
    for (const target of targets) {
      if (incoming.get(target)!.length > incoming.get(hub)!.length) hub = target;
    }
    let group = 'unlinked';
    if (tag) group = tag;
    else if (folder) group = folder + '/';
    else if (incoming.get(hub)!.length >= 2) group = '↗ ' + names.get(hub);
    else if (targets.length || incoming.get(doc.id)!.length) group = 'linked';
    membership.set(doc.id, group);
    const members = groups.get(group) ?? [];
    members.push(doc.id);
    groups.set(group, members);
  }
  return { links, incoming, outgoing, groups, membership, names };
}

export type LayoutInput = { ids: string[]; links: Link[]; membership?: Map<string, string> };
export type GraphPoint = { id: string; x: number; y: number };

/** Run the physics once, independent of the viewport and the current zoom. */
export function graphSimulation({ ids, links, membership }: LayoutInput) {
  const groups = [...new Set(ids.map(id => membership?.get(id)))];
  const centers = new Map(groups.map((group, i) => {
    const angle = i * 2 * Math.PI / groups.length - Math.PI / 2;
    const radius = groups.length > 1 ? 56 * Math.sqrt(ids.length) : 0;
    return [group, { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }];
  }));
  const nodes = ids.map(id => ({ id, x: NaN, y: NaN }));
  const simulation = forceSimulation(nodes).stop()
    .force('charge', forceManyBody().strength(-155))
    .force('link', forceLink<typeof nodes[number], { source: string; target: string }>(links.map(link => ({ ...link }))).id(node => node.id).distance(85).strength(.24))
    .force('collide', forceCollide(32))
    .force('x', forceX<typeof nodes[number]>(node => centers.get(membership?.get(node.id))!.x).strength(.14))
    .force('y', forceY<typeof nodes[number]>(node => centers.get(membership?.get(node.id))!.y).strength(.14));
  return simulation;
}

export function settledPoints(input: LayoutInput): GraphPoint[] {
  return input.ids.length ? graphSimulation(input).tick(130).nodes() : [];
}

export function layoutGraph(ids: string[], links: Link[], width: number, height: number, membership?: Map<string, string>) {
  return projectLayout(settledPoints({ids, links, membership}), links, width, height);
}

export function projectLayout(nodes: GraphPoint[], links: Link[], width: number, height: number) {
  if (!nodes.length) return { nodes: [], links: [] };
  const xs = nodes.map(n => n.x);
  const ys = nodes.map(n => n.y);
  const midX = (Math.max(...xs) + Math.min(...xs)) / 2;
  const midY = (Math.max(...ys) + Math.min(...ys)) / 2;
  const scaleX = Math.max(1, width - 116) / Math.max(1, Math.max(...xs) - Math.min(...xs));
  const scaleY = Math.max(1, height - 94) / Math.max(1, Math.max(...ys) - Math.min(...ys));
  const scale = Math.min(scaleX, scaleY, 2.3);
  return {
    nodes: nodes.map(node => ({
      id: node.id,
      x: width / 2 + (node.x - midX) * Math.min(scaleX, scale * 1.5),
      y: height / 2 - 6 + (node.y - midY) * Math.min(scaleY, scale * 1.35),
    })),
    links,
  };
}

export function graphLayout(docs: GraphDocument[]) {
  return layoutGraph(docs.map(doc => doc.id), documentLinks(docs), 700, 450);
}

/** Compact graph labels; full paths remain in accessible names and tooltips. */
export function graphLabel(name: string) {
  const leaf = name.replace(/\\/g, '/').split('/').pop()!.replace(/\.(md|markdown|txt)$/i, '');
  const chars = Array.from(leaf);
  return chars.length > 18 ? chars.slice(0, 17).join('') + '…' : leaf;
}
