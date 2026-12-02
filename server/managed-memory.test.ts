import { afterEach, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import { KnowledgeStore } from './knowledge.ts';import {manageMemory,emptyMemoryHash} from './managed-memory.ts';
import { readMemoryDoc,writeMemoryDoc } from './memory-store.ts';import {workspaceDir} from './workspace.ts';import {flushMemoryJournal} from './memory-journal.ts';
const bot=`managed-test-${process.pid}`,dir=mkdtempSync(join(tmpdir(),'managed-memory-'));const store=new KnowledgeStore(join(dir,'kb.db'));
afterEach(async()=>{await flushMemoryJournal(bot);rmSync(workspaceDir(bot),{recursive:true,force:true});});
it('creates, edits, disables, recovers and rejects stale memory mutations',()=>{
 const path='memory/preferences.md';manageMemory(store,bot,'POST',{action:'save',path,text:'喜欢蓝色',expectedHash:emptyMemoryHash});
 const current=readMemoryDoc(bot,path);expect(current.text).toBe('喜欢蓝色');
 expect(()=>manageMemory(store,bot,'POST',{action:'delete',path,expectedHash:emptyMemoryHash})).toThrow(/变化/);
 manageMemory(store,bot,'POST',{action:'save',path,text:'喜欢绿色',expectedHash:current.hash});
 manageMemory(store,bot,'POST',{action:'disable',path,expectedHash:readMemoryDoc(bot,path).hash});expect(readMemoryDoc(bot,path).exists).toBe(false);
 const archive=store.archives(bot)[0]!;expect(archive.text).toBe('喜欢绿色');expect(archive.state).toBe('disabled');
 writeMemoryDoc(bot,path,'助手后来写的新内容');expect(()=>manageMemory(store,bot,'POST',{action:'restore',id:archive.id})).toThrow(/覆盖/);
 expect(readMemoryDoc(bot,path).text).toContain('新内容');
 manageMemory(store,bot,'POST',{action:'delete',path,expectedHash:readMemoryDoc(bot,path).hash});
 manageMemory(store,bot,'POST',{action:'restore',id:archive.id});expect(readMemoryDoc(bot,path).text).toBe('喜欢绿色');
 expect(()=>manageMemory(store,'other-bot','POST',{action:'restore',id:store.archives(bot)[0]!.id})).toThrow(/不存在/);
});
it('archives the root index before clearing and restores it without overwriting',()=>{
 writeMemoryDoc(bot,'MEMORY.md','根记忆');manageMemory(store,bot,'POST',{action:'delete',path:'MEMORY.md',expectedHash:readMemoryDoc(bot,'MEMORY.md').hash});expect(readMemoryDoc(bot,'MEMORY.md').text).toBe('');
 const row=store.archives(bot).find(r=>r.path==='MEMORY.md')!;manageMemory(store,bot,'POST',{action:'restore',id:row.id});expect(readMemoryDoc(bot,'MEMORY.md').text).toBe('根记忆');
 expect(()=>manageMemory(store,bot,'POST',{action:'save',path:'../escape.md',text:'坏路径',expectedHash:emptyMemoryHash})).toThrow();
 store.close();rmSync(dir,{recursive:true,force:true});
});
