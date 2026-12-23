import { Select } from "@/components/Select";
import { DocumentEditor } from "./DocumentEditor";
import { ContentHistory } from "./ContentHistory";
import { useEffect, useMemo, useState } from 'react';
import { api, useStore } from '@/state/store';
import { t } from '@/lib/i18n';
import { KnowledgeGraph } from './KnowledgeGraph';
import { Network, FileText, Plus, Search, Info } from 'lucide-react';
import { field } from './Dialog';
type Entry={id:string;path:string;text:string;hash?:string;state:string;at?:number};
const statusKey=(s:string)=>s==='deleted'?'custombot.statusdeleted':s==='disabled'?'custombot.statusdisabled':'custombot.statusactive';
const emptyHash='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
export function AssistantMemory({onEditingChange}:{onEditingChange?:(value:boolean)=>void} = {}) {
 const {state}=useStore(); const [bot,setBot]=useState(state.bots.filter(x=>!x.hidden)[0]?.id ?? '');
 const [entries,setEntries]=useState<Entry[]>([]),[filter,setFilter]=useState('active'),[query,setQuery]=useState('');
 const [history,setHistory]=useState(false);
 const [selected,setSelected]=useState<Entry>(),[text,setText]=useState(''),[path,setPath]=useState(''),[editing,setEditing]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{onEditingChange?.(editing);return()=>onEditingChange?.(false);},[editing,onEditingChange]);
 const [graphVisible,setGraphVisible]=useState(()=>{try{return localStorage.getItem('custombot.memory.graph-visible')==='true';}catch{return false;}});
 const [reading,setReading]=useState(false);
 function toggleGraph(){setReading(false);const next=!graphVisible;setGraphVisible(next);try{localStorage.setItem('custombot.memory.graph-visible',String(next));}catch{}}
 const graphDocuments=useMemo(()=>entries.filter(e=>e.state===filter).map(e=>({id:e.id,name:e.path,text:e.text})),[entries,filter]);
 function selectNode(id:string,open=false){if(editing||busy)return;const entry=entries.find(e=>e.id===id);if(entry)choose(entry);if(open){setReading(true);setGraphVisible(false);}}
 const root=`/api/custombot/knowledge/memory/${bot}`;
 async function refresh(){if(!bot)return;const data=await api<{files:Entry[];archives:Entry[]}>(root);setEntries([...data.files,...data.archives]);}
 useEffect(()=>{let live=true;setEntries([]);setSelected(undefined);setEditing(false);setError("");if(bot)void api<{files:Entry[];archives:Entry[]}>(root).then(d=>{if(live)setEntries([...d.files,...d.archives]);}).catch(e=>{if(live)setError(String(e));});return()=>{live=false};},[bot]);
 async function act(action:string){if(busy)return;setBusy(true);setError('');try{await api(root,{method:'POST',body:JSON.stringify({action,id:selected?.id,path:selected?.path ?? `memory/${path}`,text,expectedHash:selected?.hash ?? emptyHash})});await refresh();setSelected(undefined);setEditing(false);if(reading)toggleGraph();if(action==='restore'||action==='save')setFilter('active');}catch(e){setError(String(e));}finally{setBusy(false);}}
 function choose(e:Entry){setSelected(e);setText(e.text);setEditing(false);setError('');}
 const matches = (entry:Entry) => entry.state===filter && (entry.path+' '+entry.text).toLowerCase().includes(query.toLowerCase());
 const reader=((selected||editing)?<article className="graph-reader memory-manager-reader"><header><div className="knowledge-document-title"><strong>{selected?.path.split('/').pop() ?? t('custombot.newMemory')}</strong>{selected&&<small>{selected.path}</small>}</div><span>{selected&&t(statusKey(selected.state))}</span></header>
 {!editing && !graphVisible && <button className="memory-return" onClick={()=>{setSelected(undefined);if(reading)toggleGraph();}}>{t(reading?"custombot.graphShow":"custombot.graphList")}</button>}
 {selected?.at&&<small>{new Date(selected.at).toLocaleString()}</small>}
 {(!graphVisible || editing) && <div className="knowledge-editor-actions">{editing?<><button disabled={busy||!text.trim()} onClick={()=>void act('save')}>{t('common.save')}</button><button disabled={busy} onClick={()=>setEditing(false)}>{t('common.cancel')}</button></>:selected?.state==='active'?<><button disabled={busy} onClick={()=>setEditing(true)}>{t('custombot.editContent')}</button><button disabled={busy} onClick={()=>void act('disable')}>{t('custombot.disableEntry')}</button><button disabled={busy} onClick={()=>void act('delete')}>{t('custombot.moveTrash')}</button></>:<><button disabled={busy} onClick={()=>void act('restore')}>{t('custombot.restoreEntry')}</button>{selected?.state==='disabled'&&<button disabled={busy} onClick={()=>void act('trash')}>{t('custombot.moveTrash')}</button>}</>}</div>}
 {editing?<>{!selected&&<input aria-label={t('custombot.documentName')} className={field} value={path} onChange={e=>setPath(e.target.value)} placeholder="preferences.md"/>}<DocumentEditor aria-label={t('custombot.memoryContent')} value={text} onChange={e=>setText(e.target.value)}/></>:<pre>{selected?.text}</pre>}

 <p className="mt-2 text-xs text-ink-secondary">{t('custombot.memoryOwner')}: {state.bots.find(b=>b.id===bot)?.name} · {selected?.path} · {t('custombot.memoryImpact')}</p>
 </article>:<div className="knowledge-page-empty">{t('custombot.chooseMemory')}</div>);
 return <div className="knowledge-page-body"><aside className="knowledge-page-sidebar">
 <label>{t('custombot.memoryOwner')}<Select className="w-full" value={bot} disabled={busy||editing} onChange={e=>{setBot(e.target.value);setHistory(false);setQuery("");if(reading)toggleGraph();}}>{state.bots.filter(x=>!x.hidden).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</Select></label>
 <Select className="w-full" aria-label={t('custombot.entryStatus')} disabled={editing||busy} value={filter} onChange={e=>{setFilter(e.target.value);setSelected(undefined);if(reading)toggleGraph();}}>{['active','disabled','deleted'].map(s=><option key={s} value={s}>{t(statusKey(s))}</option>)}</Select>
 <label className="knowledge-search"><Search size={15}/><input aria-label={t('custombot.graphSearch')} placeholder={t('custombot.graphSearch')} value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <button className="knowledge-add-file" disabled={!bot||busy||editing} onClick={()=>{if(reading)toggleGraph();setSelected(undefined);setPath('');setText('');setEditing(true);}}><Plus size={15}/>{t('custombot.newMemory')}</button>
 <nav className="knowledge-file-list">{entries.filter(matches).map(e=><button className="knowledge-file-open" aria-label={e.path} title={e.path} key={e.id} disabled={busy||editing} aria-current={selected?.id===e.id?'page':undefined} onClick={()=>{choose(e);setReading(graphVisible||reading);setGraphVisible(false);}}><FileText size={16}/><span className="knowledge-file-label"><span>{e.path.split('/').pop()}</span><small>{e.path.includes('/')?e.path.slice(0,e.path.lastIndexOf('/')):t('custombot.assistantMemory')}</small></span></button>)}</nav>
 </aside><section className="knowledge-page-content"><div className="knowledge-canvas-heading"><Network size={16}/><span>{t(graphVisible?'custombot.graph':'custombot.graphList')}</span><button data-graph-toggle data-memory-graph-toggle disabled={editing||busy} aria-expanded={graphVisible} onClick={toggleGraph}>{t(graphVisible?'custombot.graphHide':'custombot.graphShow')}</button></div><details className="memory-boundary"><summary><Info size={14}/>{t('custombot.assistantMemory')}</summary><p>{t('custombot.memoryBoundary')}</p></details>{error&&<p role="alert">{error}</p>}
 {!graphVisible && !selected && !editing && <div className="memory-overview">
   <h2>{state.bots.find(item=>item.id===bot)?.name}</h2>
   <div className="memory-states">{['active','disabled','deleted'].map(status=><button key={status} aria-pressed={filter===status} disabled={busy} onClick={()=>setFilter(status)}>{t(statusKey(status))} · {entries.filter(entry=>entry.state===status).length}</button>)}</div>
   {entries.filter(matches).map(entry=><button className="memory-summary" disabled={busy} key={entry.id} onClick={()=>choose(entry)}>
     <strong>{entry.path.split('/').pop()}</strong>
     <span>{entry.text.slice(0,220)}</span>
     <small>{entry.path}{entry.at ? " · "+new Date(entry.at).toLocaleString() : ""}</small>
   </button>)}
   {!entries.some(matches) && <p>{t('custombot.chooseMemory')}</p>}
 </div>}
 {(graphVisible || selected || editing) && <KnowledgeGraph key={bot+":"+filter} reading={reading && !!selected && !editing} onExpand={toggleGraph} documents={graphDocuments} providedDocuments={graphDocuments} visible={graphVisible && !editing} selectedId={selected?.id ?? (editing ? 'new' : '')} onSelect={id=>selectNode(id)} onOpen={id=>selectNode(id,true)} renderReader={()=>reader}/>}

 <button className="mt-3 text-accent underline" disabled={editing||busy} aria-expanded={history} onClick={()=>setHistory(v=>!v)}>{t('custombot.contentHistory')}</button>
 {history&&!editing&&bot&&<ContentHistory key={bot} botId={bot} onChanged={async()=>{await refresh();setSelected(undefined);}}/>}
 </section></div>;
}
