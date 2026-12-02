// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { loadLocale } from '@/lib/i18n';
vi.mock('@/state/store',()=>({api:vi.fn(async(path:string)=>path.endsWith('/a')?{id:'a',name:'计划.md',text:'[[资料]]'}:{id:'b',name:'资料.md',text:'真实文件内容'})}));
import { KnowledgeGraph } from './KnowledgeGraph';
it('renders references, opens file with keyboard, and pauses motion',async()=>{
 await loadLocale('zh'); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try {
 await act(async()=>root.render(createElement(KnowledgeGraph,{documents:[{id:'a',name:'计划.md'},{id:'b',name:'资料.md'}]})));
 expect(host.querySelectorAll('[data-edge]')).toHaveLength(1);
 await act(async()=>host.querySelector('[data-node="b"]')!.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})));
 expect(host.querySelector('.graph-reader')?.textContent).toContain('真实文件内容');
 const pause=[...host.querySelectorAll('button')].find(b=>b.textContent==='暂停漂浮')!;
 await act(async()=>pause.click());expect(pause.textContent).toBe('开启漂浮');
 } finally {await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}
});

it('keeps the selected reader mounted while collapsing and expanding the canvas',async()=>{
 await loadLocale('zh');vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 const documents=[{id:'a',name:'计划.md'}];
 try{
 await act(async()=>root.render(createElement(KnowledgeGraph,{documents,selectedId:'a',visible:true})));
 await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='编辑内容')!.click());
 const editor=host.querySelector('textarea');
 await act(async()=>root.render(createElement(KnowledgeGraph,{documents,selectedId:'a',visible:false})));
 expect(host.querySelector('.knowledge-graph-canvas svg')).toBeNull();expect(host.querySelector('textarea')).toBe(editor);
 await act(async()=>root.render(createElement(KnowledgeGraph,{documents,selectedId:'a',visible:true})));
 expect(host.querySelector('textarea')).toBe(editor);expect(host.querySelector('.knowledge-graph-canvas svg')).not.toBeNull();
 }finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}
});
it('uses one zoom transform for wheel, buttons and reset',async()=>{
 await loadLocale('zh');vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try{await act(async()=>root.render(createElement(KnowledgeGraph,{documents:[{id:'a',name:'计划.md'}]})));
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
