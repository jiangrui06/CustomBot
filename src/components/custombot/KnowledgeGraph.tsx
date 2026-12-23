import { select } from "d3-selection";
import { Minus, Plus, BookOpen, ArrowUpRight, Maximize2 } from "lucide-react";
import { zoom as createZoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import { drag } from "d3-drag";
import { KnowledgeReader } from "./KnowledgeReader";
import { Switch } from "../SettingsPrimitives";
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { t } from '@/lib/i18n';
import { api } from '@/state/store';
import { graphIndex, layoutGraph, graphLabel, type GraphDocument } from './knowledge-graph';

export function KnowledgeGraph({ documents, selectedId, onSelect, onOpen, visible = true, reading = false, onExpand, providedDocuments, renderReader, readerActions, readerStatus }: { documents: { id: string; name: string }[]; providedDocuments?: GraphDocument[]; renderReader?: (id:string)=>ReactNode; readerActions?: ReactNode; readerStatus?: string; visible?: boolean; reading?: boolean; onExpand?: () => void; selectedId?: string; onSelect?: (id: string) => void; onOpen?: (id: string) => void }) {
  const [docs, setDocs] = useState<GraphDocument[]>([]);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [paused, setPaused] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [localActive, setLocalActive] = useState('');
  const [group, setGroup] = useState('');
  const [focus, setFocus] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [size, setSize] = useState({ width: 700, height: 450 });
  const showGraph = visible || reading;
  const previewTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(previewTimer.current), []);
  const active = selectedId ?? localActive;
  useEffect(() => { clearTimeout(previewTimer.current); }, [active, visible]);
  useEffect(() => {
    if (active) setRecent(items => [active, ...items.filter(item => item !== active)].slice(0, 5));
  }, [active]);
  const setActive = (id: string) => {
    clearTimeout(previewTimer.current);
    setLocalActive(id);
    onSelect?.(id);
  };
  const openDocument = (id: string) => { clearTimeout(previewTimer.current); setActive(id); onOpen?.(id); };
  // Let a double-click finish before the preview changes the canvas width.
  const previewDocument = (id: string) => {
    clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(() => setActive(id), 300);
  };
  const updateLabels = useRef<() => void>(() => {});
  const [zoom, setZoom] = useState(1);
  const camera = useRef<ZoomTransform>(zoomIdentity);
  const zoomControl = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const advance = useRef<(elapsed: number) => void>(() => {});

  const moveZoom = (factor: number) => { if(svg.current && zoomControl.current) select(svg.current).call(zoomControl.current.scaleBy, factor); };
  const resetZoom = () => { if(svg.current && zoomControl.current) select(svg.current).call(zoomControl.current.transform, zoomIdentity); };
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!showGraph) return;
    if (providedDocuments) { setDocs(providedDocuments.slice(0,150)); setLoading(false); setError(''); return; }
    let current = true; setLoading(true); setError(''); setLocalActive('');
    // Bound the visualization, keeping the full library available in the list.
    void (async () => {
      const result: GraphDocument[] = [];
      for (let i = 0; i < Math.min(documents.length, 150); i += 8) {
        result.push(...await Promise.all(documents.slice(i, Math.min(i + 8, 150)).map(doc => api<GraphDocument>(`/api/custombot/knowledge/documents/${doc.id}`))));
        if (!current) return;
      }
      if (current) { setDocs(result); setLoading(false); }
    })().catch(cause => { if (current) { setError(String(cause)); setLoading(false); } });
    return () => { current = false; };
  }, [documents, retry, showGraph, providedDocuments]);
  const index = useMemo(() => graphIndex(showGraph ? docs : []), [docs, showGraph]);
  const { incoming, outgoing, groups, names, membership } = index;
  const currentGroup = groups.has(group) && (!active || membership.get(active) === group) ? group : '';
  const groupNames = [...groups.keys()];
  const groupName = (key: string) => {
    if (key === 'unlinked') return t('custombot.graphUnlinked');
    if (key === 'linked') return t('custombot.graphLinked');
    return key;
  };
  const color = (key: string) => {
    const slot = groupNames.indexOf(key) % 5;
    return ['var(--color-accent)', 'var(--identity-teal)', 'var(--identity-orange)', 'var(--identity-purple)', 'var(--identity-pink)'][slot];
  };
  const localId = reading ? active : '';
  const layout = useMemo(() => {
    const ids = localId
      ? [...new Set([localId, ...incoming.get(localId) ?? [], ...outgoing.get(localId) ?? []])].filter(id => names.has(id))
      : groups.get(currentGroup) ?? [...names.keys()];
    const included = new Set(ids);
    const links = index.links.filter(link => included.has(link.source) && included.has(link.target));
    return layoutGraph(ids, links, size.width, size.height, localId ? undefined : membership);
  }, [index, localId, currentGroup, size, incoming, outgoing, groups, names, membership]);
  const hasCanvas = visible || (reading && names.has(active));
  useEffect(() => {
    const canvas = svg.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      if (width && height) setSize(prev => prev.width === width && prev.height === height ? prev : { width, height });
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [hasCanvas, loading, error, reading]);
  useEffect(() => {
    clearTimeout(previewTimer.current);
    camera.current = zoomIdentity;
    setFocus('');
  }, [localId, currentGroup, showGraph]);
  useEffect(() => {
    const canvas = svg.current;
    if (!showGraph || loading || error || !canvas) return;
    const layer = canvas.querySelector<SVGGElement>('[data-graph-layer]')!;
    // Give sparse groups more room to move than dense clusters.
    const positions = layout.nodes.map((node,index) => {
      let travel = reading ? 0 : 11;
      for (const other of layout.nodes) {
        if (other !== node) travel = Math.min(travel, .16 * Math.hypot(other.x - node.x, other.y - node.y));
      }
      return {...node, baseX:node.x, baseY:node.y, phase:index * 2.4, travel, dragging:false};
    });
    type Point = typeof positions[number];
    const points = new Map(positions.map(point => [point.id, point]));
    const nodes = [...canvas.querySelectorAll<SVGGElement>('[data-node]')].map(element=>({element,label:element.querySelector('text')!,point:points.get(element.dataset.node!)!}));
    const edges = [...canvas.querySelectorAll<SVGLineElement>('[data-edge]')].map((element,index)=>({element,a:points.get(layout.links[index]!.source)!,b:points.get(layout.links[index]!.target)!}));
    // Place high-priority labels first. Use settled coordinates so motion never flickers text.
    const labels = nodes.map(({element,label,point}) => ({
      element, label, point,
      radius: Number(element.querySelector('.graph-dot')!.getAttribute('r')),
      half: (label.getComputedTextLength?.() || (label.textContent?.length ?? 0) * 12) / 2 + 4,
    }));
    updateLabels.current = () => {
      const occupied = labels.map(({point, radius}) => ({
        x: point.baseX, y: point.baseY, half: radius + 3 + point.travel, height: radius + 3 + point.travel, owner:point,
      }));
      const priority = (node: typeof labels[number]) => {
        if (node.element.hasAttribute('data-focus')) return 100;
        if (node.element.getAttribute('aria-pressed') === 'true') return 90;
        return node.radius;
      };
      const limit = Math.max(1, Math.floor(size.width * size.height * camera.current.k ** 2 / (reading ? 9300 : 15500)));
      let count = 0;
      for (const node of labels.sort((a,b) => priority(b) - priority(a))) {
        const {label, point, radius, half} = node;
        label.setAttribute('visibility', 'hidden');
        if (count >= limit && priority(node) < 90) continue;
        const gap = radius + 15;
        const options = [[0,gap], [0,-gap], [half+gap-7,0], [-half-gap+7,0]] as const;
        for (const [dx,dy] of options) {
          const x = point.baseX + dx, y = point.baseY + dy;
          const w = half + point.travel, h = 10 + point.travel;
          if (x-w < 0 || x+w > size.width || y < h || y > size.height-h) continue;
          if (occupied.some(box => box.owner !== point && Math.abs(box.x-x) < w+box.half && Math.abs(box.y-y) < h+box.height)) continue;
          label.setAttribute('x', String(dx));
          label.setAttribute('y', String(dy));
          label.setAttribute('visibility', 'visible');
          occupied.push({x,y,half:w,height:h,owner:point});
          count++;
          break;
        }
      }
    };
    const offset = (p:Point) => ({x:Math.sin(p.phase)*p.travel, y:Math.cos(p.phase)*p.travel*.78});
    const paint = (elapsed = 0) => {
      for (const {element,point:p} of nodes) {
        if (!p.dragging) {
          if (!element.hasAttribute('data-focus')) p.phase += elapsed / 1250;
          const o = offset(p);
          p.x = p.baseX + o.x;
          p.y = p.baseY + o.y;
        }
        element.setAttribute('transform',`translate(${p.x},${p.y})`);
      }
      for(const {element,a,b} of edges){element.setAttribute('x1',String(a.x));element.setAttribute('y1',String(a.y));element.setAttribute('x2',String(b.x));element.setAttribute('y2',String(b.y));}
    };
    const behavior = createZoom<SVGSVGElement,unknown>().extent([[0,0],[size.width,size.height]]).scaleExtent([.25,4])
      .filter(event=>event.type==='wheel' || (!event.button && !(event.target as Element).closest('[data-node]')))
      .on('zoom',event=>{camera.current=event.transform;layer.setAttribute('transform',event.transform.toString());setZoom(event.transform.k);});
    zoomControl.current=behavior;
    const selection=select(canvas);selection.call(behavior).on('dblclick.zoom',null).call(behavior.transform,camera.current);
    const nodeSelection=select(layer).selectAll<SVGGElement,Point>('[data-node]').datum(function(){return points.get(this.dataset.node!)!;});
    nodeSelection.call(drag<SVGGElement,Point>().container(()=>layer).clickDistance(4).subject((_event,p)=>p)
      .on('start',(event,p)=>{event.sourceEvent.stopPropagation();clearTimeout(previewTimer.current);p.dragging=true;})
      .on('drag',(event,p)=>{p.x=event.x;p.y=event.y;paint();})
      .on('end',(_event,p)=>{const o=offset(p);p.baseX=p.x-o.x;p.baseY=p.y-o.y;p.dragging=false;paint();updateLabels.current();}));
    paint();
    updateLabels.current();
    advance.current = paint;
    return ()=>{updateLabels.current=()=>{};advance.current=()=>{};selection.on('.zoom',null);nodeSelection.on('.drag',null);zoomControl.current=null;};
  }, [layout, loading, error, showGraph, reading, size]);
  // Pausing must not recreate the D3 points or discard the user's dragged positions.
  useEffect(() => {
    if (paused || !visible || reading || loading || error || !layout.nodes.length) return;
    let frame: number, last: number | undefined;
    const draw = (now: number) => {
      if (last !== undefined && !document.hidden) advance.current(Math.min(64, now - last));
      last = now;
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [paused, visible, reading, loading, error, layout.nodes.length]);
  useEffect(() => { updateLabels.current(); }, [active, focus, zoom]);
  const radius = (id: string) => (reading ? 3 : 4) + Math.min(reading ? 6 : 11, 2.5 * Math.sqrt(incoming.get(id)?.length ?? 0));
  const relations = [
    { title: t('custombot.graphIncoming'), ids: incoming.get(active) ?? [] },
    { title: t('custombot.graphOutgoing'), ids: outgoing.get(active) ?? [] },
  ];
  const highlighted = focus || active;
  const neighbors = new Set([...(incoming.get(highlighted) ?? []), ...(outgoing.get(highlighted) ?? [])]);
  const previous = recent.filter(id => id !== active && names.has(id));
  const selectRelated = (id: string) => {
    if (membership.get(id) !== currentGroup) setGroup('');
    setActive(id);
  };
  const graph = <div className={reading ? 'atlas-local' : 'knowledge-graph-canvas'}>
    <svg ref={svg} viewBox={`0 0 ${size.width} ${size.height}`} aria-label={t('custombot.graph')}>
      <g data-graph-layer>
        {layout.links.map(link => {
          const related = link.source === highlighted || link.target === highlighted;
          return <line key={JSON.stringify([link.source,link.target])} data-edge data-related={related || undefined}
            stroke={related ? 'var(--color-accent)' : color(membership.get(link.source)!)}
            opacity={related ? .76 : highlighted ? .17 : .3} strokeWidth={related ? 1.5 : 1} />;
        })}
        {layout.nodes.map(node => {
          const name = names.get(node.id)!;
          const selected = active === node.id;
          const emphasized = node.id === highlighted || neighbors.has(node.id);
          return <g key={node.id} data-node={node.id} role="button" tabIndex={0} aria-label={name}
            aria-pressed={selected} data-focus={focus === node.id || undefined} onPointerEnter={() => setFocus(node.id)} onPointerLeave={() => setFocus('')}
            onFocus={() => setFocus(node.id)} onBlur={() => setFocus('')}
            onClick={() => reading ? setActive(node.id) : previewDocument(node.id)}
            onDoubleClick={() => !reading && openDocument(node.id)}
            onKeyDown={event => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              if (event.key === 'Enter' && !reading) openDocument(node.id);
              else setActive(node.id);
            }}
            opacity={!highlighted || emphasized || selected ? 1 : .68}>
            <circle r={Math.max(12, radius(node.id) + 5)} fill="transparent" />
            <circle r={radius(node.id) + 4} className="graph-halo"/>
            <circle r={radius(node.id)} className="graph-dot" style={{fill: color(membership.get(node.id)!)}}/>
            <text textAnchor="middle" pointerEvents="none">{graphLabel(name)}</text>
            <title>{name}</title>
          </g>;
        })}
      </g>
    </svg>
    {!docs.length && <p className="graph-empty">{t('custombot.emptyLibrary')}</p>}
    {reading && onExpand && <button className="atlas-expand" aria-label={t('custombot.graphShow')} onClick={onExpand}><Maximize2 size={15}/></button>}
  </div>;
  const feedback = loading ? <p role="status">{t('custombot.graphLoading')}</p> : error ?
    <div role="alert">{error}<button onClick={() => setRetry(value => value + 1)}>{t("chat.retry")}</button></div> : null;
  const links = showGraph && !feedback && names.has(active) && <div className="atlas-relations">
    {relations.map(relation => <section key={relation.title}>
      <h3>{relation.title} · {relation.ids.length}</h3>
      {relation.ids.map(id => <button key={id} onClick={() => selectRelated(id)}>{names.get(id)}<ArrowUpRight size={14}/></button>)}
    </section>)}
  </div>;
  return <div data-knowledge-graph data-graph-collapsed={!visible || undefined} data-reading={reading || undefined}>
    {visible && <div className="knowledge-graph-toolbar">
      <span title={t('custombot.graphHint')}>{t('custombot.graphNodes')} {layout.nodes.length} · {t('custombot.graphLinks')} {layout.links.length}</span>
      <label className="graph-motion" title={t(paused ? 'custombot.graphResume' : 'custombot.graphPause')}>
        {t('custombot.graphMotion')}
        <Switch compact aria-label={t('custombot.graphMotion')} checked={!paused} onClick={() => setPaused(value => !value)} />
      </label>
      <button aria-label={t('custombot.graphZoomOut')} onClick={() => moveZoom(1/1.2)}><Minus size={16}/></button>
      <button title={t('custombot.graphFit')} onClick={resetZoom}>{Math.round(zoom * 100)}%</button>
      <button aria-label={t('custombot.graphZoomIn')} onClick={() => moveZoom(1.2)}><Plus size={16}/></button>
    </div>}
    {visible && <div className="atlas-map">
      {!feedback && groups.size > 1 && <div className="atlas-groups" role="group" aria-label={t('custombot.graphGroups')}>
        <button aria-pressed={!currentGroup} onClick={() => setGroup('')}>{t('custombot.graphAll')}</button>
        {groupNames.map(key => <button key={key} title={groupName(key)} aria-pressed={currentGroup === key}
          onClick={() => {
            setGroup(key);
            if (active && membership.get(active) !== key) setActive(groups.get(key)![0]!);
          }}><i style={{background: color(key)}}/><span>{groupName(key)}</span>{groups.get(key)!.length}</button>)}
      </div>}
      {feedback ?? graph}
      {docs.length > 0 && <small className="atlas-legend">{documents.length > 150 ? t('custombot.graphLimit') : t('custombot.graphSizeHint')}</small>}
    </div>}
    {active && <div key="reader" className="atlas-detail">
      {renderReader ? renderReader(active) : <KnowledgeReader preview={visible && !!onOpen} status={readerStatus} actions={readerActions} key={active} id={active}
        onClose={() => setActive('')} onSaved={updated => setDocs(current => current.map(doc => doc.id === updated.id ? updated : doc))} />}
      {visible && <>
        {names.has(active) && <div className="atlas-counts">{relations.map(item => <div key={item.title}><strong>{item.ids.length}</strong><span>{item.title}</span></div>)}</div>}
        {onOpen && <button className="atlas-open" onClick={() => openDocument(active)}><BookOpen size={15}/>{t('custombot.graphRead')}</button>}
        {previous.length > 0 && <div className="atlas-relations"><section><h3>{t('custombot.graphRecent')}</h3>
          {previous.map(id => <button key={id} onClick={() => selectRelated(id)}>{names.get(id)}<ArrowUpRight size={14}/></button>)}
        </section></div>}
        {links}
      </>}
    </div>}
    {reading && <aside className="atlas-context">
      <h3>{t('custombot.graphLocal')}</h3>
      {feedback ?? (names.has(active) ? graph : <p>{t('custombot.graphLimit')}</p>)}
      {links}
    </aside>}
    {!visible && !active && <div className="knowledge-page-empty">{t("custombot.selectMemory")}</div>}
  </div>;
}
