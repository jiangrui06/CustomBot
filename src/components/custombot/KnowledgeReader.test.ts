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

it('keeps the newer draft and its correct save base when the first PUT responds after returning to the editor', async () => {
  await loadLocale('zh');
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const id = 'late-save-test';
  const response = Promise.withResolvers<void>();
  let stored = 'original';
  const writes: { text: string; expectedText: string }[] = [];
  fixture.api.mockImplementation(async (_path: string, options?: { body: string }) => {
    if (options) {
      const write = JSON.parse(options.body);
      writes.push(write);
      if (write.expectedText !== stored) throw new Error('stale');
      stored = write.text;
      if (writes.length === 1) await response.promise;
    }
    return { id, name: 'late.md', text: stored };
  });
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const open = () => act(async () => root.render(createElement(KnowledgeReader, { id, onClose: vi.fn(), onSaved: vi.fn() })));
  const reopen = async () => { await act(async () => root.render(null)); await open(); };
  const click = (label: string) => act(async () => [...host.querySelectorAll('button')].find(b => b.textContent === label)!.click());
  const edit = (value: string) => act(async () => {
    const el = host.querySelector('textarea')!;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  try {
    await open();
    await click('编辑内容');
    await edit('first revision');
    await click('保存');
    await reopen();
    await edit('second draft');
    await act(async () => response.resolve());
    await reopen();
    expect(host.querySelector('textarea')?.value).toBe('second draft');
    await click('保存');
    expect(writes.at(-1)).toEqual({ text: 'second draft', expectedText: 'first revision' });
    expect(stored).toBe('second draft');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

it('reads drafts only for editing and keeps the last input when draft acknowledgments are delayed', async () => {
  await loadLocale('zh');
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  const host=document.createElement('div');
  document.body.append(host);
  const root=createRoot(host);
  const id='owner-test';
  const delayed=Promise.withResolvers<void>();
  const writes: {text:string|null; revision:string; expectedRevision:string|null}[]=[];
  const server={id,name:'local.md',text:'published'};
  const draft={revision:'first',text:'restored',original:server.text};
  fixture.api.mockImplementation(async (path:string,opts?:RequestInit)=>{
    if (path.endsWith('/draft')) {
      const body=JSON.parse(String(opts?.body));
      writes.push(body);
      if(writes.length===1) await delayed.promise;
      return {revision:body.revision};
    }
    return path.includes('editor=1')?{...server,draft}:server;
  });
  const show=(preview:boolean)=>act(async()=>root.render(createElement(KnowledgeReader,{id,preview,onSaved:vi.fn(),onClose:vi.fn()})));
  const edit=(text:string)=>act(async()=>{
    const el=host.querySelector('textarea')!;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(el,text);
    el.dispatchEvent(new Event('input',{bubbles:true}));
  });
  try {
    await show(true);
    expect(host.querySelector('textarea')).toBeNull();
    expect(host.textContent).not.toContain('restored');
    await show(false);
    expect(host.querySelector('textarea')?.value).toBe('restored');
    expect(writes).toHaveLength(0);
    await edit('newer');await edit('newest');
    expect(writes).toHaveLength(1);
    await act(async()=>delayed.resolve());
    expect(writes[1]).toMatchObject({text:'newest',expectedRevision:writes[0]!.revision});
    await act(async()=>[...host.querySelectorAll('button')].find(button=>button.textContent==='取消')!.click());
    expect(writes[2]).toMatchObject({text:null,expectedRevision:writes[1]!.revision});
    expect(host.querySelector('textarea')).toBeNull();
    expect(host.textContent).toContain('published');
  } finally {
    await act(async()=>root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
