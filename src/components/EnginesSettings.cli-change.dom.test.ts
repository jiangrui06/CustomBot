// @vitest-environment happy-dom
import {act,createElement} from 'react';
import {createRoot} from 'react-dom/client';
import {it,expect,vi} from 'vitest';
import {setLocale} from '@/lib/i18n';
const f=vi.hoisted(()=>({api:vi.fn()}));
vi.mock('@/state/store',async original=>({...await original<typeof import('@/state/store')>(),api:f.api}));
import {CustomPicker} from './EnginesSettings';
it('validates the default path through the same staged endpoint',async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);setLocale('en');f.api.mockReset();f.api.mockResolvedValue({candidates:[],undoToken:'undo'});
 const el=document.createElement('div'),root=createRoot(el);document.body.append(el);
 try{await act(async()=>root.render(createElement(CustomPicker,{instance:{instanceId:'one',cli:'old'} as never,resetToDefault:true,cliDefault:'codex',onSaved:async()=>{},onClose:()=>{}})));
 expect(el.querySelector('input')).toBeNull();const button=[...el.querySelectorAll('button')].find(b=>b.textContent==='Verify and save')!;expect(button.disabled).toBe(false);await act(async()=>button.click());expect(JSON.parse(f.api.mock.lastCall![1].body)).toEqual({cli:'',expectedCli:'old',verify:true});
 }finally{await act(async()=>root.unmount());el.remove();vi.unstubAllGlobals();}
});
it('retains the editor on failure and makes unverified saving an explicit separate action',async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);setLocale('en');
 const container=document.createElement('div');document.body.append(container);const root=createRoot(container),saved=vi.fn(async()=>{}),closed=vi.fn(),committed=vi.fn();
 f.api.mockImplementation(async(_path,init)=>{if(!init?.method)return {candidates:[]};if(JSON.parse(init.body).verify)throw Error('Authentication required');return {undoToken:'undo-test'};});
 try{
 await act(async()=>root.render(createElement(CustomPicker,{instance:{instanceId:'one',driverKind:'customAcp',cli:'old'} as never,onSaved:saved,onClose:closed,onCommitted:committed})));
 const input=container.querySelector('input')!;
 await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'new');input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));});
 const click=async(text:string)=>{const button=[...container.querySelectorAll('button')].find(b=>b.textContent===text)!;expect(button).toBeTruthy();await act(async()=>button.click());};
 await click('Verify and save');expect(saved).not.toHaveBeenCalled();expect(closed).not.toHaveBeenCalled();expect(container.textContent).toContain('Authentication required');
 await click('Save path only (unverified)');expect(f.api.mock.lastCall?.[0]).toBe('/api/instances/one/cli-change');expect(JSON.parse(f.api.mock.lastCall?.[1].body)).toEqual({cli:'new',expectedCli:'old',verify:false});expect(committed).toHaveBeenCalledWith('undo-test');expect(saved).toHaveBeenCalledOnce();
 }finally{await act(async()=>root.unmount());container.remove();vi.unstubAllGlobals();}
});
