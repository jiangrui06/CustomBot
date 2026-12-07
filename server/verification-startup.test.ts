import {expect,it,vi} from 'vitest';
import {loadVerificationRegistry} from './verification-startup.ts';
it('times out startup, bounds abandoned drivers and disposes late arrivals',async()=>{
 let finish!:()=>void;const registry={load:()=>new Promise<void>(r=>finish=r),disposeAll:vi.fn(async()=>{})};
 await expect(loadVerificationRegistry(registry,{},new AbortController().signal,10)).rejects.toThrow('timed out');
 expect(registry.disposeAll).not.toHaveBeenCalled();finish();await new Promise(r=>setImmediate(r));expect(registry.disposeAll).toHaveBeenCalledOnce();
 await expect(loadVerificationRegistry({load:async()=>{},disposeAll:async()=>{}},{},new AbortController().signal)).resolves.toBeUndefined();
});
it('cancels hanging startup without waiting for the driver',async()=>{
 const stop=new AbortController();let release!:()=>void;
 const registry={load:()=>new Promise<void>(r=>release=r),disposeAll:vi.fn(async()=>{})};
 const pending=expect(loadVerificationRegistry(registry,{},stop.signal)).rejects.toThrow('cancelled');await new Promise(r=>setImmediate(r));stop.abort();await pending;release();await new Promise(r=>setImmediate(r));expect(registry.disposeAll).toHaveBeenCalledOnce();
});
it('keeps abandoned startup capacity bounded until drivers settle',async()=>{
 const stops=[new AbortController(),new AbortController()];const releases:Array<()=>void>=[];
 const pending=stops.map(stop=>expect(loadVerificationRegistry({load:()=>new Promise<void>(r=>releases.push(r)),disposeAll:async()=>{}},{},stop.signal)).rejects.toThrow('cancelled'));
 await new Promise(r=>setImmediate(r));stops.forEach(s=>s.abort());await Promise.all(pending);
 await expect(loadVerificationRegistry({load:async()=>{},disposeAll:async()=>{}},{},new AbortController().signal)).rejects.toThrow('busy');
 releases.forEach(r=>r());await new Promise(r=>setImmediate(r));
});
