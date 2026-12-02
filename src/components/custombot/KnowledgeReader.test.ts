// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { loadLocale } from '@/lib/i18n';
const fixture=vi.hoisted(()=>({api:vi.fn()}));
vi.mock('@/state/store',()=>({api:fixture.api}));
import { KnowledgeReader } from './KnowledgeReader';
it('saves actual edited text, reports failure, and cancels without writing',async()=>{
 await loadLocale('zh');vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
 let stored='原始记忆';let fail=false;
 fixture.api.mockImplementation(async(_path:string,options?:{body:string})=>{
 if(options){if(fail)throw new Error('保存失败');stored=JSON.parse(options.body).text;}
 return {id:'reader-test',name:'记忆.md',text:stored};});
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host);const saved=vi.fn();const closed=vi.fn();
 const click=async(label:string)=>act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent===label)!.click());
 const change=async(value:string)=>act(async()=>{const el=host.querySelector('textarea')!;Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));});
 try{
 await act(async()=>root.render(createElement(KnowledgeReader,{id:'reader-test',onClose:closed,onSaved:saved})));
 const close=host.querySelector<HTMLButtonElement>('button[aria-label="关闭"]')!;
 expect(close.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
 await act(async()=>close.click());expect(closed).toHaveBeenCalledOnce();
 await click('编辑内容');await change('更新记忆');await click('保存');
 expect(stored).toBe('更新记忆');expect(saved).toHaveBeenCalledWith(expect.objectContaining({text:'更新记忆'}));expect(host.textContent).toContain('已保存');
 await click('编辑内容');await change('不保存');fail=true;await click('保存');expect(host.querySelector('textarea')?.value).toBe('不保存');expect(host.textContent).toContain('保存失败');
 await click('取消');expect(host.querySelector('pre')?.textContent).toBe('更新记忆');expect(stored).toBe('更新记忆');
 }finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}
});
