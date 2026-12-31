import { Select } from "@/components/Select";
import { DocumentEditor } from "./DocumentEditor";
import { Network, FileText, Plus, Search, Settings2, X, Trash2, FolderOpen, ChevronLeft, Brain, PanelLeft } from "lucide-react";
import { useActiveLocale } from "@/lib/use-active-locale";
import { t } from "@/lib/i18n";
import { randomUuid } from "@/lib/random-uuid";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, useStore } from "@/state/store";
import { field, primary } from "./Dialog";

import { AssistantMemory } from "./AssistantMemory";
import { KnowledgeImport } from "./KnowledgeImport";
import { KnowledgeGraph } from "./KnowledgeGraph";
import { KnowledgeSubmission } from "./knowledge-submission";

const root = "/api/custombot/knowledge";
type Library = { id: string; name: string; documents: number; disabled?:number;deleted?:number };
type Document = { id: string; name: string; characters: number;disabled?:number;deleted?:number };
const emptyDocuments: Document[] = [];
function DocumentRename({ document, busy, save }: {
  document: Document;
  busy: boolean;
  save: (name: string) => void;
}) {
  const [name, setName] = useState("");
  return <details className="knowledge-rename">
    <summary>{t("custombot.renameEntry")}</summary>
    <input aria-label={t("custombot.renameEntry")} placeholder={document.name} value={name}
      disabled={busy} onChange={event => setName(event.target.value)} />
    <button disabled={busy || !name.trim()} onClick={() => save(name)}>{t("common.save")}</button>
  </details>;
}

export function KnowledgeDialog({ onClose }: { onClose: () => void }) {
  useActiveLocale();
  const [memoryEditing,setMemoryEditing]=useState(false);
  const [tab,setTab]=useState("knowledge");
  const [view,setView]=useState("active");
  const [newFile,setNewFile]=useState(false);
  const [fileName,setFileName]=useState("");
  const [fileText,setFileText]=useState("");
  const fileRevision = useRef(0);
  const submission = useRef<KnowledgeSubmission | null>(null);
  const [libraryName, setLibraryName] = useState("");
  const pendingLibrary = useRef<{name: string; requestId: string} | null>(null);
  const { state, dispatch } = useStore();
  const [libraries, setLibraries] = useState<Library[]>([]);
  const [selected, setSelected] = useState("");
  const [list, setList] = useState<{ library: Library; documents: Document[] }>();
  const currentLibrary = libraries.find(library => library.id === selected);
  // A library refresh installs fresh objects. Never show a list, reader or
  // destructive actions belonging to a previous selection or refresh.
  const documents = list && list.library === currentLibrary ? list.documents : emptyDocuments;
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
  const [name, setName] = useState("");
  const [scope, setScope] = useState("");
  const [bindingLoading, setBindingLoading] = useState(false);
  const [bound, setBound] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function chooseLibrary(id: string) {
    if (id === selected && currentLibrary === list?.library) return;
    setSelected(id);
    setActiveDoc("");
    setList(undefined);
    setQuery("");
    setLibraryName("");
    resetFile();
    setView("active");
    setError("");
    if (reading) toggleGraph();
  }
  const libraryRequest = useRef(0);
  async function refresh(created?: string) {
    const request = ++libraryRequest.current;
    try {
      const data = await api<{ libraries: Library[] }>(`${root}?all=1`);
      if (libraryRequest.current !== request) return;
      setLibraries(data.libraries);
      if (created) chooseLibrary(created);
      else setSelected(value => value || data.libraries[0]?.id || "");
    } catch (cause) {
      if (libraryRequest.current === request) setError(String(cause));
    }
  }
  useEffect(() => {
    void refresh();
    return () => { libraryRequest.current++; };
  }, []);
  // Only this effect loads documents. A completed write refreshes the
  // libraries; it never issues another request using its captured selection.
  useEffect(() => {
    if (!currentLibrary) return;
    let current = true;
    void api<{ documents: Document[] }>(`${root}/${currentLibrary.id}?all=1`).then(data => {
      if (current) setList({ library: currentLibrary, documents: data.documents });
    }).catch(cause => { if (current) setError(String(cause)); });
    return () => { current = false; };
  }, [currentLibrary]);
  useEffect(() => { let current = true; setBound([]); setBindingLoading(Boolean(scope)); if (scope) void api<{ ids: string[] }>(`${root}/bindings?scope=${encodeURIComponent(scope)}`).then(data => { if (current) { setBound(data.ids); setBindingLoading(false); } }).catch(cause => { if (current) setError(String(cause)); }); return () => { current = false; }; }, [scope]);
  async function run(action: () => Promise<void | { createdLibrary: string }>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await action();
      await refresh(result?.createdLibrary);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }
  const currentDoc=documents.find(d=>d.id===activeDoc);
  function resetFile() {
    fileRevision.current++;
    submission.current = null;
    setNewFile(false);
    setFileName("");
    setFileText("");
  }
  async function saveFile() {
    const revision = fileRevision.current;
    const operation = submission.current ??= new KnowledgeSubmission();
    await operation.submit({ library:selected, name:fileName, text:fileText });
    if (fileRevision.current === revision) resetFile();
  }
  async function change(kind:string,id:string,action:string,name?:string){ await api(`${root}/${kind}/${id}/manage`,{method:"POST",body:JSON.stringify({action,name})});setActiveDoc("");if(kind==="libraries")setLibraryName("");if (reading) toggleGraph(); }
  const shownDocuments=useMemo(()=>documents.filter(d=>view==="deleted"?Boolean(d.deleted):!d.deleted),[documents,view]);
  const graphDocuments=useMemo(()=>shownDocuments.filter(d=>!d.deleted),[shownDocuments]);
  return <main data-knowledge-page className="knowledge-page">
    <header className="knowledge-page-header"><button className="knowledge-back" disabled={memoryEditing} onClick={onClose} aria-label={t("custombot.close")}><ChevronLeft size={18}/></button><Network size={18}/><h1>{t("custombot.knowledge")}</h1></header>
    {error && <p role="alert" className="px-6 py-2 text-sm text-danger">{error}</p>}
    <div className="knowledge-tabs" role="tablist"><button disabled={memoryEditing} role="tab" aria-selected={tab==="knowledge"} onClick={()=>setTab("knowledge")}><FolderOpen size={16}/>{t("custombot.library")}</button><button disabled={memoryEditing} role="tab" aria-selected={tab==="memory"} onClick={()=>setTab("memory")}><Brain size={16}/>{t("custombot.assistantMemory")}</button></div>
    {tab==="memory" ? <AssistantMemory onEditingChange={setMemoryEditing}/> : <div className="knowledge-page-body" data-files-hidden={filesHidden || undefined}><aside className="knowledge-page-sidebar">
      <div className="knowledge-library-heading"><FolderOpen size={17}/><Select className="w-full" aria-label={t("custombot.library")} disabled={busy || newFile} value={selected} onChange={event => chooseLibrary(event.target.value)}><option value="">{t("custombot.chooseLibrary")}</option>{libraries.map(item => <option key={item.id} value={item.id}>{item.name}{item.deleted ? ` · ${t("custombot.statusdeleted")}` : item.disabled ? ` · ${t("custombot.statusdisabled")}` : ""}</option>)}</Select></div>
      <div className="knowledge-file-tools"><button title={t("custombot.newLibrary")} aria-label={t("custombot.newLibrary")} onClick={() => setManage(!manage)}><Plus size={17}/></button><KnowledgeImport key={selected} library={currentLibrary} busy={busy || newFile} run={run}/><button title={t("custombot.access")} aria-label={t("custombot.access")} aria-expanded={manage} onClick={() => setManage(!manage)}><Settings2 size={17}/></button></div>
      <div className="knowledge-entry-controls"><button disabled={!selected||busy||Boolean(currentLibrary?.deleted)} onClick={()=>setNewFile(!newFile)}>{t("custombot.newDocument")}</button><Select className="w-full" aria-label={t("custombot.entryStatus")} value={view} onChange={e=>{setView(e.target.value);setActiveDoc("");if (reading) toggleGraph();}}><option value="active">{t("custombot.statusactive")}</option><option value="deleted">{t("custombot.statusdeleted")}</option></Select></div>
      <label className="knowledge-search"><Search size={14}/><input aria-label={t("custombot.graphSearch")} placeholder={t("custombot.graphSearch")} value={query} onChange={event => setQuery(event.target.value)}/></label>
      <nav className="knowledge-file-list" aria-label={t("custombot.graphList")}>{shownDocuments.filter(doc => doc.name.toLowerCase().includes(query.toLowerCase())).map(doc => <div key={doc.id} className="knowledge-file-row"><button className="knowledge-file-open" aria-current={activeDoc === doc.id ? "page" : undefined} onClick={() => openDocument(doc.id)} onDoubleClick={() => openDocument(doc.id)}><FileText size={16}/><span title={doc.name}>{doc.name}</span>{(doc.deleted||doc.disabled)?<small>{t(doc.deleted?"custombot.statusdeleted":"custombot.statusdisabled")}</small>:null}</button>{!doc.deleted && <button className="knowledge-file-delete" aria-label={`${t("custombot.delete")} ${doc.name}`} disabled={busy} onClick={() => void run(async () => { await api(`${root}/documents/${doc.id}`, { method:"DELETE" }); if(activeDoc===doc.id)setActiveDoc(""); })}><Trash2 size={13}/></button>}</div>)}</nav>
      {!documents.length && !error && <p className="knowledge-file-empty">{t(currentLibrary && list?.library !== currentLibrary ? "custombot.graphLoading" : "custombot.emptyLibrary")}</p>}
      <footer className="knowledge-library-footer"><FolderOpen size={15}/><span>{libraries.find(item => item.id === selected)?.name || "CustomBot"}</span><span>{documents.length}</span></footer>
    </aside>
    <section className="knowledge-page-content">
      <div className="knowledge-canvas-heading">
        <button className="knowledge-files-toggle" aria-label={t("custombot.graphList")} aria-pressed={!filesHidden} onClick={() => setFilesHidden(!filesHidden)}><PanelLeft size={16}/></button>
        <span>{currentLibrary?.name ?? t("custombot.library")}</span><button data-graph-toggle hidden={view === "deleted" || newFile} aria-expanded={graphVisible} onClick={toggleGraph}><Network size={14}/>{t(graphVisible ? "custombot.graphHide" : "custombot.graphShow")}</button></div>
      {newFile && <form className="knowledge-inline-form" onSubmit={event => { event.preventDefault(); void run(saveFile); }}>
        <input required className={field} aria-label={t("custombot.documentName")} placeholder="notes.md" value={fileName}
          onChange={event => { fileRevision.current++; setFileName(event.target.value); }} />
        <DocumentEditor required className="knowledge-editor" aria-label={t("custombot.memoryContent")} value={fileText}
          onChange={event => { fileRevision.current++; setFileText(event.target.value); }} />
        <button disabled={busy}>{t("common.save")}</button>
        <button type="button" onClick={() => setNewFile(false)}>{t("common.cancel")}</button>
      </form>}

      {currentLibrary && !newFile && list?.library !== currentLibrary ? <div className="knowledge-page-empty">{!error && <p role="status">{t("custombot.graphLoading")}</p>}</div> : selected && !newFile && !currentDoc?.deleted ? <KnowledgeGraph libraryId={selected} key={`${selected}:${documents.map(d=>`${d.id}-${d.disabled}-${d.name}`).join()}`} documents={graphDocuments} visible={graphVisible && view !== "deleted"} reading={reading && !!activeDoc && view !== "deleted"} onExpand={toggleGraph} selectedId={currentDoc?.id ?? ""} onSelect={setActiveDoc} onOpen={openDocument} readerStatus={`${currentLibrary?.name ?? ""} · ${t(currentDoc?.disabled || currentLibrary?.disabled || currentLibrary?.deleted ? "custombot.statusdisabled" : "custombot.statusactive")}`} readerActions={currentDoc && <><button disabled={busy} onClick={()=>void run(()=>change("documents",currentDoc.id,currentDoc.disabled?"enable":"disable"))}>{t(currentDoc.disabled?"custombot.enableEntry":"custombot.disableEntry")}</button><button disabled={busy} onClick={()=>void run(()=>change("documents",currentDoc.id,"delete"))}>{t("custombot.moveTrash")}</button><DocumentRename key={currentDoc.id} document={currentDoc} busy={busy} save={value => void run(() => change("documents", currentDoc.id, "rename", value))}/></>}/> : currentDoc?.deleted ? <div className="knowledge-page-empty"><button disabled={busy} onClick={()=>void run(()=>change("documents",currentDoc.id,"restore"))}>{t("custombot.restoreEntry")}</button><Trash2 size={30}/><p>{currentDoc.name} · {t("custombot.statusdeleted")}</p></div> : newFile ? null : <div className="knowledge-page-empty"><Network size={34}/><p>{t("custombot.chooseLibrary")}</p><button onClick={() => setManage(true)}>{t("custombot.newLibrary")}</button></div>}
    </section>
    {manage && <aside className="knowledge-manage"><header><strong>{t("custombot.library")}</strong><button aria-label={t("custombot.close")} onClick={() => setManage(false)}><X size={17}/></button></header>
    <form data-custombot-library-create className="flex flex-wrap items-end gap-2" onSubmit={event => {
      event.preventDefault();
      if (newFile || !name.trim()) return;
      void run(async () => {
        // A retry of this form reuses its operation, while a new submission
        // after acceptance may intentionally use exactly the same name.
        const pending = pendingLibrary.current;
        const intent = pending?.name === name.trim() ? pending : { name: name.trim(), requestId: randomUuid() };
        pendingLibrary.current = intent;
        const answer = await api<{ id: string }>(root, { method: "POST", body: JSON.stringify(intent) });
        if (!answer?.id) throw new Error(t("custombot.importUnconfirmed"));
        pendingLibrary.current = null;
        setName("");
        return { createdLibrary: answer.id };
      });
    }}><label className="flex-1 text-sm">{t("custombot.newLibrary")}<input required maxLength={100} className={field} disabled={busy} value={name} onChange={event => setName(event.target.value)} placeholder={t("custombot.libraryExample")} /></label><button disabled={busy || newFile || !name.trim()} className={primary}>{t("custombot.create")}</button></form>
    {currentLibrary && <div className="knowledge-entry-controls"><input aria-label={t("custombot.renameLibrary")} placeholder={currentLibrary.name} value={libraryName} disabled={busy} onChange={e=>setLibraryName(e.target.value)}/><button disabled={busy||!libraryName.trim()||Boolean(currentLibrary.deleted)} onClick={()=>void run(()=>change("libraries",selected,"rename",libraryName))}>{t("custombot.renameEntry")}</button>{currentLibrary.deleted?<button disabled={busy} onClick={()=>void run(()=>change("libraries",selected,"restore"))}>{t("custombot.restoreEntry")}</button>:<><button disabled={busy} onClick={()=>void run(()=>change("libraries",selected,currentLibrary.disabled?"enable":"disable"))}>{t(currentLibrary.disabled?"custombot.enableEntry":"custombot.disableEntry")}</button><button disabled={busy} onClick={()=>void run(()=>change("libraries",selected,"delete"))}>{t("custombot.moveTrash")}</button></>}</div>}
    <label className="mt-5 block text-sm">{t("custombot.access")}<Select className="w-full" disabled={busy} value={scope} onChange={event => setScope(event.target.value)}><option value="">{t("custombot.chooseScope")}</option><optgroup label={t("custombot.assistant")}>{state.bots.filter(bot => !bot.hidden).map(bot => <option key={bot.id} value={`bot:${bot.id}`}>{bot.name}</option>)}</optgroup><optgroup label={t("custombot.projects")}>{state.groups.filter(group => !group.dm).map(group => <option key={group.id} value={`group:${group.id}`}>{group.name}</option>)}</optgroup></Select></label>
    {scope && <div className="mt-3 space-y-2">{libraries.map(item => <label key={item.id} className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={busy || bindingLoading} checked={bound.includes(item.id)} onChange={event => { const ids = event.target.checked ? [...bound, item.id] : bound.filter(id => id !== item.id); void run(async () => { await api(`${root}/bindings?scope=${encodeURIComponent(scope)}`, { method: "PUT", body: JSON.stringify({ ids }) }); setBound(ids); }); }} />{item.name}</label>)}</div>}
    {scope.startsWith("bot:") && <button className="mt-4 text-sm underline" onClick={() => { dispatch({ type: "toggleSettings", botId: scope.slice(4), open: true, section: "memory" }); onClose(); }}>{t("custombot.editMemory")}</button>}
<p className="mt-6 text-xs text-ink-secondary">{t("custombot.knowledgeHelp")}</p></aside>}
    </div>}
  </main>;
}
