import { select } from "d3-selection";
import { Minus, Plus } from "lucide-react";
import { zoom as createZoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import { drag } from "d3-drag";
import { KnowledgeReader } from "./KnowledgeReader";
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { t } from '@/lib/i18n';
import { api } from '@/state/store';
import { graphLayout, graphLabel, type GraphDocument } from './knowledge-graph';

export function KnowledgeGraph({ documents, selectedId, onSelect, onOpen, visible = true, providedDocuments, renderReader, readerActions, readerStatus }: { documents: { id: string; name: string }[]; providedDocuments?: GraphDocument[]; renderReader?: (id:string)=>ReactNode; readerActions?: ReactNode; readerStatus?: string; visible?: boolean; selectedId?: string; onSelect?: (id: string) => void; onOpen?: (id: string) => void }) {
  const [docs, setDocs] = useState<GraphDocument[]>([]);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [paused, setPaused] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [localActive, setLocalActive] = useState('');
  const previewTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(previewTimer.current), []);
  const active = selectedId ?? localActive;
  const setActive = (id: string) => { setLocalActive(id); onSelect?.(id); };
  const openDocument = (id: string) => { clearTimeout(previewTimer.current); setActive(id); onOpen?.(id); };
  // Let a double-click finish before the preview changes the canvas width.
  const previewDocument = (id: string) => { clearTimeout(previewTimer.current); previewTimer.current = setTimeout(() => setActive(id), 300); };
  const [zoom, setZoom] = useState(1);
  const camera = useRef<ZoomTransform>(zoomIdentity);
  const zoomControl = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const clock = useRef(0);
  const isPaused = useRef(paused); isPaused.current = paused;
  const moveZoom = (factor: number) => { if(svg.current && zoomControl.current) select(svg.current).call(zoomControl.current.scaleBy, factor); };
  const resetZoom = () => { if(svg.current && zoomControl.current) select(svg.current).call(zoomControl.current.transform, zoomIdentity); };
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!visible) return;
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
  }, [documents, retry, visible, providedDocuments]);
  const layout = useMemo(() => graphLayout(visible ? docs : []), [docs, visible]);
  useEffect(() => {
    const canvas = svg.current;
    if (!visible || loading || error || !canvas) return;
    const layer = canvas.querySelector<SVGGElement>('[data-graph-layer]')!;
    type Point = {id:string; x:number; y:number; baseX:number; baseY:number; index:number; dragging:boolean};
    const points = new Map(layout.nodes.map((node,index)=>[node.id,{...node,baseX:node.x,baseY:node.y,index,dragging:false}]));
    const nodes = [...canvas.querySelectorAll<SVGGElement>('[data-node]')].map(element=>({element,label:element.querySelector('text')!,point:points.get(element.dataset.node!)!}));
    const edges = [...canvas.querySelectorAll<SVGLineElement>('[data-edge]')].map((element,index)=>({element,a:points.get(layout.links[index]!.source)!,b:points.get(layout.links[index]!.target)!}));
    const offset = (p:Point) => ({x:Math.sin(clock.current/4200+p.index*2.4)*4,y:Math.cos(clock.current/5300+p.index*1.7)*3});
    const paint = () => {
      for(const {element,label,point:p} of nodes){ const o=offset(p);if(!p.dragging){p.x=p.baseX+o.x;p.y=p.baseY+o.y;} element.setAttribute('transform',`translate(${p.x},${p.y})`); label.setAttribute('transform',`translate(${-o.x},${-o.y})`); }
      for(const {element,a,b} of edges){element.setAttribute('x1',String(a.x));element.setAttribute('y1',String(a.y));element.setAttribute('x2',String(b.x));element.setAttribute('y2',String(b.y));}
    };
    const behavior = createZoom<SVGSVGElement,unknown>().extent([[0,0],[700,450]]).scaleExtent([.25,4])
      .filter(event=>event.type==='wheel' || (!event.button && !(event.target as Element).closest('[data-node]')))
      .on('zoom',event=>{camera.current=event.transform;layer.setAttribute('transform',event.transform.toString());setZoom(event.transform.k);});
    zoomControl.current=behavior;
    const selection=select(canvas);selection.call(behavior).on('dblclick.zoom',null).call(behavior.transform,camera.current);
    const nodeSelection=select(layer).selectAll<SVGGElement,Point>('[data-node]').datum(function(){return points.get(this.dataset.node!)!;});
    nodeSelection.call(drag<SVGGElement,Point>().container(()=>layer).clickDistance(4).subject((_event,p)=>p)
      .on('start',(event,p)=>{event.sourceEvent.stopPropagation();clearTimeout(previewTimer.current);p.dragging=true;})
      .on('drag',(event,p)=>{p.x=event.x;p.y=event.y;paint();})
      .on('end',(_event,p)=>{const o=offset(p);p.baseX=p.x-o.x;p.baseY=p.y-o.y;p.dragging=false;paint();}));
    let frame=0,last:number|undefined;
    const draw=(time:number)=>{if(!isPaused.current && !document.hidden){if(last!==undefined) clock.current+=Math.min(32,time-last);paint();}last=time;frame=requestAnimationFrame(draw);};
    paint();frame=requestAnimationFrame(draw);
    return ()=>{cancelAnimationFrame(frame);selection.on('.zoom',null);nodeSelection.on('.drag',null);zoomControl.current=null;};
  }, [layout, loading, error, visible]);
  const incoming = useMemo(() => {
    const counts = new Map<string, number>();
    for (const link of layout.links) counts.set(link.target, (counts.get(link.target) ?? 0) + 1);
    return counts;
  }, [layout]);
  const radius = (id: string) => 4 + Math.min(10, 2 * Math.sqrt(incoming.get(id) ?? 0));
  const names = new Map(docs.map(doc => [doc.id, doc.name]));
  const relations = [
    { title: t('custombot.graphIncoming'), ids: layout.links.filter(link => link.target === active).map(link => link.source) },
    { title: t('custombot.graphOutgoing'), ids: layout.links.filter(link => link.source === active).map(link => link.target) },
  ];
  const neighbors = new Set(layout.links.filter(link => link.source === active || link.target === active).flatMap(link => [link.source, link.target]));
  return <div data-knowledge-graph data-graph-collapsed={!visible || undefined}>
    {visible && <div className="knowledge-graph-toolbar"><span>{t('custombot.graphHint')}</span><button onClick={() => setPaused(!paused)} aria-pressed={paused}>{t(paused ? 'custombot.graphResume' : 'custombot.graphPause')}</button><button title={t('custombot.graphZoomOut')} aria-label={t('custombot.graphZoomOut')} onClick={() => moveZoom(1/1.2)}><Minus size={16} aria-hidden="true" /></button><button onClick={() => resetZoom()}>{Math.round(zoom * 100)}%</button><button title={t('custombot.graphZoomIn')} aria-label={t('custombot.graphZoomIn')} onClick={() => moveZoom(1.2)}><Plus size={16} aria-hidden="true" /></button></div>}
    {visible && (loading ? <p role="status">{t('custombot.graphLoading')}</p> : error ? <div role="alert">{error}<button onClick={() => setRetry(value => value + 1)}>{t("chat.retry")}</button></div> : <>
    <div className="knowledge-graph-canvas"><svg ref={svg} viewBox="0 0 700 450" aria-label={t('custombot.graph')}>
      <g data-graph-layer>
      {layout.links.map(link => <line key={`${link.source}:${link.target}`} data-edge data-related={link.source === active || link.target === active || undefined} stroke="currentColor" opacity={active && (link.source === active || link.target === active) ? .7 : .16} strokeWidth={active && (link.source === active || link.target === active) ? 2 : 1} />)}
      {layout.nodes.map((node, i) => <g key={node.id} data-node={node.id} role="button" tabIndex={0} aria-label={docs[i]!.name} aria-pressed={active === node.id} onClick={() => previewDocument(node.id)} onDoubleClick={() => openDocument(node.id)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); if (event.key === 'Enter') openDocument(node.id); else setActive(node.id); } }} opacity={!active || node.id === active || neighbors.has(node.id) ? 1 : .35}>
        <circle r={radius(node.id) + 4} className="graph-halo"/><circle r={radius(node.id)} className="graph-dot"/><text y={radius(node.id) + 15} textAnchor="middle">{graphLabel(docs[i]!.name)}</text><title>{docs[i]!.name}</title>
      </g>)}
      </g></svg>{docs.length > 0 && <small className="atlas-legend">{t("custombot.graphSizeHint")}</small>}{!docs.length && <p className="graph-empty">{t('custombot.emptyLibrary')}</p>}</div>
      {documents.length > 150 && <p>{t('custombot.graphLimit')}</p>}

    </>)}
      {active && <div className="atlas-detail">{(renderReader ? renderReader(active) : <KnowledgeReader status={readerStatus} actions={readerActions} key={active} id={active} onClose={() => setActive('')} onSaved={updated => setDocs(current => current.map(doc => doc.id === updated.id ? updated : doc))} />)}
        {visible && !loading && !error && names.has(active) && <div className="atlas-relations">{relations.map(group => <section key={group.title}>
          <h3>{group.title} · {group.ids.length}</h3>
          {group.ids.map(id => <button key={id} onClick={() => setActive(id)}>{names.get(id)} <span aria-hidden="true">↗</span></button>)}
        </section>)}</div>}
      </div>}

    {!visible && !active && <div className="knowledge-page-empty">{t("custombot.selectMemory")}</div>}
  </div>;
}
