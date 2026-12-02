// @vitest-environment happy-dom
import {act,createElement} from 'react';import {createRoot} from 'react-dom/client';import {it,expect,vi} from 'vitest';import {loadLocale} from '@/lib/i18n';
const f=vi.hoisted(()=>({api:vi.fn()}));vi.mock('@/state/store',()=>({api:f.api,useStore:()=>({state:{bots:[{id:'bot1',name:'助手一'}]}})}));vi.mock('./Dialog',()=>({field:''}));
import {AssistantMemory} from './AssistantMemory';
it('shows assistant memories separately, sends hash-protected disable and restores archived memory',async()=>{
 await loadLocale('zh');vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 let archived=false;f.api.mockImplementation(async(_p:string,o?:{body:string})=>{if(o){const b=JSON.parse(o.body);if(b.action==='disable')archived=true;else if(b.action==='restore')archived=false;return {ok:true};}return {files:archived?[]:[{id:'memory/a.md',path:'memory/a.md',text:'偏好',hash:'abc',state:'active'}],archives:archived?[{id:'backup',path:'memory/a.md',text:'偏好',state:'disabled'}]:[]};});
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);const button=(name:string)=>[...host.querySelectorAll('button')].find(b=>b.getAttribute("aria-label")===name || b.textContent===name)!;
 try{await act(async()=>root.render(createElement(AssistantMemory)));await act(async()=>button('memory/a.md').click());expect(host.textContent).toContain('偏好');expect(host.querySelector('.knowledge-file-label>span')?.textContent).toBe('a.md');expect(host.querySelector('.memory-boundary')?.tagName).toBe('DETAILS');await act(async()=>button('停用').click());expect(f.api).toHaveBeenCalledWith(expect.any(String),expect.objectContaining({body:expect.stringContaining('"expectedHash":"abc"')}));
 await act(async()=>{const select=host.querySelectorAll('select')[1]!;select.value='disabled';select.dispatchEvent(new Event('change',{bubbles:true}));});await act(async()=>button('memory/a.md').click());await act(async()=>button('恢复').click());expect(f.api).toHaveBeenCalledWith(expect.any(String),expect.objectContaining({body:expect.stringContaining('"id":"backup"')}));
 }finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}
});
it('reuses the graph for real memory links, persists collapse preference and opens nodes',async()=>{
 await loadLocale('zh');vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);localStorage.clear();
 f.api.mockResolvedValue({files:[{id:'MEMORY.md',path:'MEMORY.md',text:'[偏好](memory/preferences.md)',state:'active'},{id:'memory/preferences.md',path:'memory/preferences.md',text:'中文',state:'active'}],archives:[]});
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 try{await act(async()=>root.render(createElement(AssistantMemory)));await act(async()=>host.querySelector<HTMLButtonElement>('[data-memory-graph-toggle]')!.click());expect(host.querySelectorAll('[data-node]')).toHaveLength(2);expect(host.querySelectorAll('[data-edge]')).toHaveLength(1);expect(localStorage.getItem('custombot.memory.graph-visible')).toBe('true');
 await act(async()=>host.querySelector('[data-node="memory/preferences.md"]')!.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})));expect(host.querySelector('.knowledge-graph-canvas')).toBeNull();expect(host.querySelector('.graph-reader pre')?.textContent).toBe('中文');expect(f.api.mock.calls.every(([url])=>url.includes('/memory/'))).toBe(true);
 }finally{await act(async()=>root.unmount());host.remove();localStorage.clear();vi.unstubAllGlobals();}
});
