// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { loadLocale } from '@/lib/i18n';
import { api } from '@/state/store';
vi.mock('@/state/store',()=>({api:vi.fn(async(path:string)=>path.endsWith('/graph')?{
 nodes:[{id:'a',name:'计划.md'},{id:'b',name:'资料.md'}],links:[{source:'a',target:'b'}]
}:path.endsWith('/a')?{id:'a',name:'计划.md',text:'[[资料]]'}:{id:'b',name:'资料.md',text:'真实文件内容'})}));
import { KnowledgeGraph } from './KnowledgeGraph';
it('renders references, opens file with keyboard, and pauses motion',async()=>{
 await loadLocale('zh'); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try {
 await act(async()=>root.render(createElement(KnowledgeGraph,{libraryId:"one",documents:[{id:'a',name:'计划.md'},{id:'b',name:'资料.md'}]})));
 expect(host.querySelectorAll('[data-edge]')).toHaveLength(1);
 expect(vi.mocked(api).mock.calls.map(call=>call[0])).toEqual(['/api/custombot/knowledge/one/graph']);
 await act(async()=>host.querySelector('[data-node="b"]')!.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})));
 expect(host.querySelector('.graph-reader')?.textContent).toContain('真实文件内容');
 const motion=host.querySelector<HTMLButtonElement>('[role="switch"][aria-label="节点漂浮"]')!;
 expect(motion.getAttribute('aria-checked')).toBe('true');
 await act(async()=>motion.click());expect(motion.getAttribute('aria-checked')).toBe('false');
 } finally {await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}
});

it('respects reduced motion, moves visibly with labels and edges, then freezes in place', async () => {
  await loadLocale('zh');
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({matches: true}));
  let nextFrame: FrameRequestCallback | undefined;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { nextFrame = cb; return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => { nextFrame = undefined; });
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    const documents = [{id:'a',name:'计划.md',text:'[[资料]]'}, {id:'b',name:'资料.md',text:''}];
    await act(async () => root.render(createElement(KnowledgeGraph,{libraryId:"one",documents,providedDocuments:documents})));
    const motion = host.querySelector<HTMLButtonElement>('[role="switch"]')!;
    const point = host.querySelector('[data-node="a"]')!;
    const edge = host.querySelector('[data-edge]')!;
    const x = () => Number(edge.getAttribute('x1'));
    const start = x();
    expect(motion.getAttribute('aria-checked')).toBe('false');
    expect(nextFrame).toBeUndefined();
    await act(async () => motion.click());
    for (let ms = 0; ms <= 1000; ms += 20) nextFrame!(ms);
    expect(x() - start).toBeGreaterThan(5);
    expect(point.getAttribute('transform')).toContain(String(x()));
    expect(point.querySelector('text')!.hasAttribute('transform')).toBe(false);
    const end = x();
    await act(async () => motion.click());
    expect(nextFrame).toBeUndefined();
    expect(x()).toBe(end);
    await act(async () => motion.click());
    nextFrame!(9000);
    expect(x()).toBe(end);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

it('keeps the selected reader mounted while collapsing and expanding the canvas',async()=>{
 await loadLocale('zh');vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 const documents=[{id:'a',name:'计划.md'}];
 try{
 await act(async()=>root.render(createElement(KnowledgeGraph,{libraryId:"one",documents,selectedId:'a',visible:true})));
 await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='编辑内容')!.click());
 const editor=host.querySelector('textarea');
 await act(async()=>root.render(createElement(KnowledgeGraph,{libraryId:"one",documents,selectedId:'a',visible:false})));
 expect(host.querySelector('.knowledge-graph-canvas svg')).toBeNull();expect(host.querySelector('textarea')).toBe(editor);
 await act(async()=>root.render(createElement(KnowledgeGraph,{libraryId:"one",documents,selectedId:'a',visible:true})));
 expect(host.querySelector('textarea')).toBe(editor);expect(host.querySelector('.knowledge-graph-canvas svg')).not.toBeNull();
 }finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}
});
it('measures the local graph when switching back from a file outside the graph limit', async () => {
  await loadLocale('zh');
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const observe = vi.fn();
  vi.stubGlobal('ResizeObserver', class { observe = observe; disconnect() {} });
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const documents = [{id: 'a', name: '计划.md', text: ''}];
  const reader = (selectedId: string) => createElement(KnowledgeGraph, {
    documents, providedDocuments: documents, selectedId, visible: false, reading: true, renderReader: () => null,
  });
  try {
    await act(async () => root.render(reader('outside')));
    expect(host.querySelector('.atlas-local svg')).toBeNull();
    await act(async () => root.render(reader('a')));
    const canvas = host.querySelector('.atlas-local svg');
    expect(canvas).not.toBeNull();
    expect(observe).toHaveBeenCalledWith(canvas);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
it('uses one zoom transform for wheel, buttons and reset',async()=>{
 await loadLocale('zh');vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try{await act(async()=>root.render(createElement(KnowledgeGraph,{libraryId:"one",documents:[{id:'a',name:'计划.md'}]})));
 const svg=host.querySelector('.knowledge-graph-canvas svg')!,layer=host.querySelector('[data-graph-layer]')!;
 // happy-dom lacks SVG matrix math; real coordinates are covered in Chrome acceptance.
 Object.defineProperty(svg,'createSVGPoint',{value:()=>({x:0,y:0,matrixTransform(){return {x:this.x,y:this.y};}})});
 Object.defineProperty(svg,'getScreenCTM',{value:()=>({inverse:()=>({})})});
 await act(async()=>svg.dispatchEvent(new WheelEvent('wheel',{deltaY:-120,clientX:200,clientY:200,bubbles:true,cancelable:true})));
 expect(layer.getAttribute('transform')).not.toBe('translate(0,0) scale(1)');
 await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent?.endsWith('%'))!.click());expect(layer.getAttribute('transform')).toBe('translate(0,0) scale(1)');
 await act(async()=>host.querySelector<HTMLButtonElement>('[aria-label="放大"]')!.click());expect(layer.getAttribute('transform')).toContain('scale(1.2)');
 }finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}
});
it('filters graph groups without resolving ambiguous targets again and follows cross-group links', async () => {
  await loadLocale('zh');
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const documents = [
    { id: 'a', name: '计划.md', text: '#设计 [[资料]] [[重名]]' },
    { id: 'b', name: '资料.md', text: '#开发' },
    { id: 'c', name: '重名.md', text: '#设计' },
    { id: 'd', name: '重名.txt', text: '#开发' },
  ];
  try {
    await act(async () => root.render(createElement(KnowledgeGraph, { documents, providedDocuments: documents })));
    expect(host.querySelectorAll('[data-edge]')).toHaveLength(1);
    await act(async () => host.querySelector<HTMLButtonElement>('.atlas-groups button:nth-child(2)')!.click());
    expect(host.querySelectorAll('[data-node]')).toHaveLength(2);
    expect(host.querySelectorAll('[data-edge]')).toHaveLength(0);
    await act(async () => host.querySelector('[data-node="a"]')!.dispatchEvent(new KeyboardEvent('keydown', {key:' ', bubbles:true})));
    await act(async () => host.querySelector<HTMLButtonElement>('.atlas-relations button')!.click());
    expect(host.querySelectorAll('[data-node]')).toHaveLength(4);
    expect(host.querySelector('[data-node="b"]')?.getAttribute('aria-pressed')).toBe('true');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

it('does not commit a late graph for a previously selected library',async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 let release!: (value: unknown) => void;
 const held = new Promise<unknown>(resolve=>{release=resolve;});
 vi.mocked(api).mockResolvedValueOnce({nodes:[],links:[]});
 try {
  const render = (id:string)=>root.render(createElement(KnowledgeGraph,{libraryId:id,documents:[{id,name:id+'.md'}]}));
  await act(async()=>render('empty'));
  vi.mocked(api).mockReturnValueOnce(held);
  await act(async()=>render('old'));
  const stop = vi.mocked(api).mock.calls.at(-1)?.[1]?.signal;
  vi.mocked(api).mockResolvedValueOnce({nodes:[{id:'new',name:'new.md'}],links:[]});
  await act(async()=>render('new'));
  expect(stop?.aborted).toBe(true);
  await act(async()=>release({nodes:[{id:'old',name:'old.md'}],links:[]}));
  expect(host.querySelector('[data-node="old"]')).toBeNull();
  expect(host.querySelector('[data-node="new"]')).not.toBeNull();
 } finally {await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}
});

it('uses names outside the memory overview to reject ambiguous and shadowed links', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const send = vi.fn();
  vi.stubGlobal('Worker', class { postMessage = send; terminate() {} });
  const host = document.createElement('div');
  const root = createRoot(host);
  const docs = [
    { id: 'from', name: 'memory/source.md', text: '[[Target]] [relative](same.md) [[unique]]' },
    { id: 'leaf', name: 'memory/Target.md', text: '' },
    { id: 'root', name: 'same.md', text: '' },
    { id: 'unique', name: 'unique.md', text: '' },
    ...Array.from({length: 146}, (_, i) => ({ id: String(i), name: i + '.md', text: '' })),
  ];
  const hidden = (name: string) => ({ id: name, name, get text(): string { throw Error('read hidden body'); } });
  try {
    const render = (providedDocuments: typeof docs) =>
      root.render(createElement(KnowledgeGraph, { documents: providedDocuments, providedDocuments }));
    await act(async () => render([...docs, hidden('memory/log/Target.md'), hidden('memory/same.md')]));
    const input = send.mock.calls[0]![0];
    expect(input.ids).toHaveLength(150);
    expect(input.links).toEqual([{ source: 'from', target: 'unique' }]);
    await act(async () => render(docs));
    expect(send.mock.calls[1]![0].links).toEqual([
      { source: 'from', target: 'leaf' }, { source: 'from', target: 'root' }, { source: 'from', target: 'unique' },
    ]);
  } finally { await act(async () => root.unmount()); vi.unstubAllGlobals(); }
});

it('terminates an obsolete force layout and never posts the document body to its worker', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  type Job = { ids: string[]; links: unknown[] };
  const workers: FakeWorker[] = [];
  class FakeWorker {
    job?: Job;
    onmessage?: (event: { data: unknown }) => void;
    terminate = vi.fn();
    constructor() { workers.push(this); }
    postMessage(input: Job) { this.job = input; }
    reply() { this.onmessage?.({ data: this.job!.ids.map((id,i)=>({id, x: i, y: i})) }); }
  }
  vi.stubGlobal('Worker', FakeWorker);
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
  const render = (prefix:string) => {
    const docs = Array.from({length:20},(_,i)=>({id:prefix+i, name: prefix+i+'.md', text: 'private body'}));
    root.render(createElement(KnowledgeGraph,{documents:docs,providedDocuments:docs}));
  };
  try {
    await act(async()=>render('a'));
    expect(workers).toHaveLength(1);
    expect(JSON.stringify(workers[0]!.job)).not.toContain('private body');
    await act(async()=>render('b'));
    expect(workers[0]!.terminate).toHaveBeenCalled();
    await act(async()=>workers[1]!.reply());
    await act(async()=>workers[0]!.reply());
    expect(host.querySelectorAll('[data-node]')).toHaveLength(20);
    expect(host.querySelector('[data-node="b0"]')).not.toBeNull();
    expect(host.querySelector('[data-node="a0"]')).toBeNull();
  } finally { await act(async()=>root.unmount()); host.remove(); vi.unstubAllGlobals(); }
});
