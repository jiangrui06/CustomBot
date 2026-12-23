import { Select } from "@/components/Select";
import { DocumentEditor } from "./DocumentEditor";
import { Network, FileText, Plus, Upload, Search, Settings2, X, Trash2, FolderOpen, ChevronLeft, Brain, PanelLeft } from "lucide-react";
import { useActiveLocale } from "@/lib/use-active-locale";
import { t } from "@/lib/i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, useStore } from "@/state/store";
import { field, primary } from "./Dialog";

import { AssistantMemory } from "./AssistantMemory";
import { KnowledgeGraph } from "./KnowledgeGraph";

const root = "/api/custombot/knowledge";
type Library = { id: string; name: string; documents: number; disabled?:number;deleted?:number };
type Document = { id: string; name: string; characters: number;disabled?:number;deleted?:number };
export function KnowledgeDialog({ onClose }: { onClose: () => void }) {
  useActiveLocale();
  const [memoryEditing,setMemoryEditing]=useState(false);
  const [tab,setTab]=useState("knowledge");
  const [view,setView]=useState("active");
  const [newFile,setNewFile]=useState(false);
  const [fileName,setFileName]=useState("");
  const [fileText,setFileText]=useState("");
  const [rename,setRename]=useState("");
  const { state, dispatch } = useStore();
  const [libraries, setLibraries] = useState<Library[]>([]);
  const [selected, setSelected] = useState("");
  const [documents, setDocuments] = useState<Document[]>([]);
  const [graphVisible, setGraphVisible] = useState(() => { try { return localStorage.getItem("custombot.knowledge.graph-visible") !== "false"; } catch { return true; } });
  const [reading, setReading] = useState(false);
  const [filesHidden, setFilesHidden] = useState(false);
  function toggleGraph() {
    setReading(false);
    const next = !graphVisible; setGraphVisible(next); try { localStorage.setItem("custombot.knowledge.graph-visible", String(next)); } catch { /* View still works when storage is unavailable. */ } }
  const [manage, setManage] = useState(false);
  const [query, setQuery] = useState("");
  const [activeDoc, setActiveDoc] = useState("");
  // Opening a document uses the existing full-width reader without changing
  // the user's persisted preference for the graph on their next visit.
  function openDocument(id: string) {
    setActiveDoc(id);
    setReading(graphVisible || reading);
    setGraphVisible(false);
    setFilesHidden(false);
  }
  const upload = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [scope, setScope] = useState("");
  const [bindingLoading, setBindingLoading] = useState(false);
  const [bound, setBound] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function refresh() { const data = await api<{ libraries: Library[] }>(`${root}?all=1`); setLibraries(data.libraries); setSelected(value => value || data.libraries[0]?.id || ""); }
  useEffect(() => { void refresh().catch(cause => setError(String(cause))); }, []);
  useEffect(() => { let current = true; setDocuments([]); if (selected) void api<{ documents: Document[] }>(`${root}/${selected}?all=1`).then(data => { if (current) setDocuments(data.documents); }).catch(cause => { if (current) setError(String(cause)); }); return () => { current = false; }; }, [selected]);
  useEffect(() => { let current = true; setBound([]); setBindingLoading(Boolean(scope)); if (scope) void api<{ ids: string[] }>(`${root}/bindings?scope=${encodeURIComponent(scope)}`).then(data => { if (current) { setBound(data.ids); setBindingLoading(false); } }).catch(cause => { if (current) setError(String(cause)); }); return () => { current = false; }; }, [scope]);
  async function run(action: () => Promise<void>) { if (busy) return; setBusy(true); setError(""); try { await action(); await refresh(); if (selected) setDocuments((await api<{ documents: Document[] }>(`${root}/${selected}?all=1`)).documents); } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); } finally { setBusy(false); } }
  const currentDoc=documents.find(d=>d.id===activeDoc);
  const currentLibrary=libraries.find(l=>l.id===selected);
  async function change(kind:string,id:string,action:string,name?:string){ await api(`${root}/${kind}/${id}/manage`,{method:"POST",body:JSON.stringify({action,name})});setActiveDoc("");setRename("");if (reading) toggleGraph(); }
  const shownDocuments=useMemo(()=>documents.filter(d=>view==="deleted"?Boolean(d.deleted):!d.deleted),[documents,view]);
  const graphDocuments=useMemo(()=>shownDocuments.filter(d=>!d.deleted),[shownDocuments]);
  return <main data-knowledge-page className="knowledge-page">
    <header className="knowledge-page-header"><button className="knowledge-back" disabled={memoryEditing} onClick={onClose} aria-label={t("custombot.close")}><ChevronLeft size={18}/></button><Network size={18}/><h1>{t("custombot.knowledge")}</h1></header>
    {error && <p role="alert" className="px-6 py-2 text-sm text-danger">{error}</p>}
    <div className="knowledge-tabs" role="tablist"><button disabled={memoryEditing} role="tab" aria-selected={tab==="knowledge"} onClick={()=>setTab("knowledge")}><FolderOpen size={16}/>{t("custombot.library")}</button><button disabled={memoryEditing} role="tab" aria-selected={tab==="memory"} onClick={()=>setTab("memory")}><Brain size={16}/>{t("custombot.assistantMemory")}</button></div>
    {tab==="memory" ? <AssistantMemory onEditingChange={setMemoryEditing}/> : <div className="knowledge-page-body" data-files-hidden={filesHidden || undefined}><aside className="knowledge-page-sidebar">
      <div className="knowledge-library-heading"><FolderOpen size={17}/><Select className="w-full" aria-label={t("custombot.library")} disabled={busy} value={selected} onChange={event => { setSelected(event.target.value); setActiveDoc(""); if (reading) toggleGraph(); }}><option value="">{t("custombot.chooseLibrary")}</option>{libraries.map(item => <option key={item.id} value={item.id}>{item.name}{item.deleted ? ` · ${t("custombot.statusdeleted")}` : item.disabled ? ` · ${t("custombot.statusdisabled")}` : ""}</option>)}</Select></div>
      <div className="knowledge-file-tools"><button title={t("custombot.newLibrary")} aria-label={t("custombot.newLibrary")} onClick={() => setManage(!manage)}><Plus size={17}/></button><button title={t("custombot.import")} aria-label={t("custombot.import")} disabled={!selected || busy} onClick={() => upload.current?.click()}><Upload size={17}/></button><button title={t("custombot.access")} aria-label={t("custombot.access")} aria-expanded={manage} onClick={() => setManage(!manage)}><Settings2 size={17}/></button></div>
      <input disabled={busy} ref={upload} hidden type="file" accept=".txt,.md,.markdown" multiple onChange={event => { const files = [...(event.target.files ?? [])]; event.target.value = ""; void run(async () => { for (const file of files) { if (file.size > 512 * 1024) throw new Error(t("custombot.fileTooLarge", { name: file.name })); const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()); await api(`${root}/${selected}?all=1`, { method: "POST", body: JSON.stringify({ name: file.name, text }) }); } }); }} />
      <div className="knowledge-entry-controls"><button disabled={!selected||busy||Boolean(currentLibrary?.deleted)} onClick={()=>setNewFile(!newFile)}>{t("custombot.newDocument")}</button><Select className="w-full" aria-label={t("custombot.entryStatus")} value={view} onChange={e=>{setView(e.target.value);setActiveDoc("");if (reading) toggleGraph();}}><option value="active">{t("custombot.statusactive")}</option><option value="deleted">{t("custombot.statusdeleted")}</option></Select></div>
      <label className="knowledge-search"><Search size={14}/><input aria-label={t("custombot.graphSearch")} placeholder={t("custombot.graphSearch")} value={query} onChange={event => setQuery(event.target.value)}/></label>
      <nav className="knowledge-file-list" aria-label={t("custombot.graphList")}>{shownDocuments.filter(doc => doc.name.toLowerCase().includes(query.toLowerCase())).map(doc => <div key={doc.id} className="knowledge-file-row"><button className="knowledge-file-open" aria-current={activeDoc === doc.id ? "page" : undefined} onClick={() => openDocument(doc.id)} onDoubleClick={() => openDocument(doc.id)}><FileText size={16}/><span title={doc.name}>{doc.name}</span>{(doc.deleted||doc.disabled)?<small>{t(doc.deleted?"custombot.statusdeleted":"custombot.statusdisabled")}</small>:null}</button>{!doc.deleted && <button className="knowledge-file-delete" aria-label={`${t("custombot.delete")} ${doc.name}`} disabled={busy} onClick={() => void run(async () => { await api(`${root}/documents/${doc.id}`, { method:"DELETE" }); if(activeDoc===doc.id)setActiveDoc(""); })}><Trash2 size={13}/></button>}</div>)}</nav>
      {!documents.length && <p className="knowledge-file-empty">{t("custombot.emptyLibrary")}</p>}
      <footer className="knowledge-library-footer"><FolderOpen size={15}/><span>{libraries.find(item => item.id === selected)?.name || "CustomBot"}</span><span>{documents.length}</span></footer>
    </aside>
    <section className="knowledge-page-content">
      <div className="knowledge-canvas-heading">
        <button className="knowledge-files-toggle" aria-label={t("custombot.graphList")} aria-pressed={!filesHidden} onClick={() => setFilesHidden(!filesHidden)}><PanelLeft size={16}/></button>
        <span>{currentLibrary?.name ?? t("custombot.library")}</span><button data-graph-toggle hidden={view === "deleted" || newFile} aria-expanded={graphVisible} onClick={toggleGraph}><Network size={14}/>{t(graphVisible ? "custombot.graphHide" : "custombot.graphShow")}</button></div>
      {newFile && <form className="knowledge-inline-form" onSubmit={e=>{e.preventDefault();void run(async()=>{await api(`${root}/${selected}`,{method:"POST",body:JSON.stringify({name:fileName,text:fileText,overwrite:false})});setNewFile(false);setFileName("");setFileText("");});}}><input required className={field} aria-label={t("custombot.documentName")} placeholder="notes.md" value={fileName} onChange={e=>setFileName(e.target.value)}/><DocumentEditor required className="knowledge-editor" aria-label={t("custombot.memoryContent")} value={fileText} onChange={e=>setFileText(e.target.value)}/><button disabled={busy}>{t("common.save")}</button><button type="button" onClick={()=>setNewFile(false)}>{t("common.cancel")}</button></form>}

      {selected && !newFile && !currentDoc?.deleted ? <KnowledgeGraph key={`${selected}:${documents.map(d=>`${d.id}-${d.disabled}-${d.name}`).join()}`} documents={graphDocuments} visible={graphVisible && view !== "deleted"} reading={reading && !!activeDoc && view !== "deleted"} onExpand={toggleGraph} selectedId={activeDoc} onSelect={id => { setActiveDoc(id); setRename(""); }} onOpen={openDocument} readerStatus={`${currentLibrary?.name ?? ""} · ${t(currentDoc?.disabled || currentLibrary?.disabled || currentLibrary?.deleted ? "custombot.statusdisabled" : "custombot.statusactive")}`} readerActions={currentDoc && <><button disabled={busy} onClick={()=>void run(()=>change("documents",currentDoc.id,currentDoc.disabled?"enable":"disable"))}>{t(currentDoc.disabled?"custombot.enableEntry":"custombot.disableEntry")}</button><button disabled={busy} onClick={()=>void run(()=>change("documents",currentDoc.id,"delete"))}>{t("custombot.moveTrash")}</button><details className="knowledge-rename"><summary>{t("custombot.renameEntry")}</summary><input aria-label={t("custombot.renameEntry")} placeholder={currentDoc.name} value={rename} onChange={e=>setRename(e.target.value)}/><button disabled={busy||!rename.trim()} onClick={()=>void run(()=>change("documents",currentDoc.id,"rename",rename))}>{t("common.save")}</button></details></>}/> : currentDoc?.deleted ? <div className="knowledge-page-empty"><button disabled={busy} onClick={()=>void run(()=>change("documents",currentDoc.id,"restore"))}>{t("custombot.restoreEntry")}</button><Trash2 size={30}/><p>{currentDoc.name} · {t("custombot.statusdeleted")}</p></div> : newFile ? null : <div className="knowledge-page-empty"><Network size={34}/><p>{t("custombot.chooseLibrary")}</p><button onClick={() => setManage(true)}>{t("custombot.newLibrary")}</button></div>}
    </section>
    {manage && <aside className="knowledge-manage"><header><strong>{t("custombot.library")}</strong><button aria-label={t("custombot.close")} onClick={() => setManage(false)}><X size={17}/></button></header>
    <form data-custombot-library-create className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); void run(async () => { const answer = await api<{ id: string }>(root, { method: "POST", body: JSON.stringify({ name }) }); setName(""); setSelected(answer.id); }); }}><label className="flex-1 text-sm">{t("custombot.newLibrary")}<input required maxLength={100} className={field} value={name} onChange={event => setName(event.target.value)} placeholder={t("custombot.libraryExample")} /></label><button disabled={busy || !name.trim()} className={primary}>{t("custombot.create")}</button></form>
    {currentLibrary && <div className="knowledge-entry-controls"><input aria-label={t("custombot.renameLibrary")} placeholder={currentLibrary.name} value={rename} onChange={e=>setRename(e.target.value)}/><button disabled={busy||!rename.trim()||Boolean(currentLibrary.deleted)} onClick={()=>void run(()=>change("libraries",selected,"rename",rename))}>{t("custombot.renameEntry")}</button>{currentLibrary.deleted?<button disabled={busy} onClick={()=>void run(()=>change("libraries",selected,"restore"))}>{t("custombot.restoreEntry")}</button>:<><button disabled={busy} onClick={()=>void run(()=>change("libraries",selected,currentLibrary.disabled?"enable":"disable"))}>{t(currentLibrary.disabled?"custombot.enableEntry":"custombot.disableEntry")}</button><button disabled={busy} onClick={()=>void run(()=>change("libraries",selected,"delete"))}>{t("custombot.moveTrash")}</button></>}</div>}
    <label className="mt-5 block text-sm">{t("custombot.access")}<Select className="w-full" disabled={busy} value={scope} onChange={event => setScope(event.target.value)}><option value="">{t("custombot.chooseScope")}</option><optgroup label={t("custombot.assistant")}>{state.bots.filter(bot => !bot.hidden).map(bot => <option key={bot.id} value={`bot:${bot.id}`}>{bot.name}</option>)}</optgroup><optgroup label={t("custombot.projects")}>{state.groups.filter(group => !group.dm).map(group => <option key={group.id} value={`group:${group.id}`}>{group.name}</option>)}</optgroup></Select></label>
    {scope && <div className="mt-3 space-y-2">{libraries.map(item => <label key={item.id} className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={busy || bindingLoading} checked={bound.includes(item.id)} onChange={event => { const ids = event.target.checked ? [...bound, item.id] : bound.filter(id => id !== item.id); void run(async () => { await api(`${root}/bindings?scope=${encodeURIComponent(scope)}`, { method: "PUT", body: JSON.stringify({ ids }) }); setBound(ids); }); }} />{item.name}</label>)}</div>}
    {scope.startsWith("bot:") && <button className="mt-4 text-sm underline" onClick={() => { dispatch({ type: "toggleSettings", botId: scope.slice(4), open: true, section: "memory" }); onClose(); }}>{t("custombot.editMemory")}</button>}
<p className="mt-6 text-xs text-ink-secondary">{t("custombot.knowledgeHelp")}</p></aside>}
    </div>}
  </main>;
}
