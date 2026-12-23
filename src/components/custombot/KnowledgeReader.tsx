import { DocumentEditor } from "./DocumentEditor";
import { ContentHistory } from "./ContentHistory";
import { X } from "lucide-react";
import { useEffect, useState, type ReactNode } from 'react';
import { api } from '@/state/store';
import { t } from '@/lib/i18n';
import type { GraphDocument } from './knowledge-graph';
// Keep unfinished edits during in-app navigation, without persisting private text in browser storage.
const drafts = new Map<string, { text: string; original: string }>();
function warnDrafts(event: BeforeUnloadEvent) { if (drafts.size) { event.preventDefault(); event.returnValue = ''; } }
function syncDraftWarning() { window.removeEventListener('beforeunload', warnDrafts); if (drafts.size) window.addEventListener('beforeunload', warnDrafts); }
export function KnowledgeReader({ id, onClose, onSaved, actions, status, preview }: { preview?: boolean; status?: string; actions?: ReactNode; id: string; onClose: () => void; onSaved: (doc: GraphDocument) => void }) {
  const [doc, setDoc] = useState<GraphDocument>();
  const [editing, setEditing] = useState(drafts.has(id));
  const [text, setText] = useState(drafts.get(id)?.text ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [history, setHistory] = useState(false);
  useEffect(() => { let live = true; void api<GraphDocument>(`/api/custombot/knowledge/documents/${id}`).then(value => { if (live) setDoc(value); }).catch(cause => { if (live) setError(String(cause)); }); return () => { live = false; }; }, [id]);
  const dirty = editing && text !== doc?.text;

  async function save() {
    if (!doc || busy) return;
    setBusy(true); setError('');
    try {
      const updated = await api<GraphDocument>(`/api/custombot/knowledge/documents/${id}`, { method: 'PUT', body: JSON.stringify({ text, expectedText: drafts.get(id)?.original ?? doc.text }) });
      drafts.delete(id); syncDraftWarning(); setDoc(updated); setEditing(false); setSaved(true); onSaved(updated);
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  }
  return <article className="graph-reader memory-manager-reader"><header><strong>{doc?.name ?? t('custombot.graphLoading')}</strong>{status ? <span>{status}</span> : <button className="ui-icon-button" title={t('custombot.close')} aria-label={t('custombot.close')} disabled={busy} onClick={onClose}><X size={18} aria-hidden="true" /></button>}</header>
    {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
    {doc && preview && !editing ? <pre>{doc.text.slice(0, 320)}</pre> : doc && <><div className="knowledge-editor-actions">{editing?<><button disabled={busy || !text.trim() || !dirty} onClick={() => void save()}>{t('common.save')}</button><button disabled={busy} onClick={() => { drafts.delete(id); syncDraftWarning(); setEditing(false); setError(''); }}>{t('common.cancel')}</button></>:<><button onClick={() => { setText(doc.text); setEditing(true); setSaved(false); }}>{t('custombot.editContent')}</button>{actions}{saved && <span role="status">{t('custombot.memorySaved')}</span>}</>}</div>
    <p className="text-xs text-ink-secondary">{t('custombot.knowledgeImpact')}</p>
    {editing?<DocumentEditor aria-label={t('custombot.memoryContent')} value={text} disabled={busy} onChange={event => { const value = event.target.value; setText(value); drafts.set(id, { text:value, original:drafts.get(id)?.original ?? doc.text }); syncDraftWarning(); }}/>:<><pre>{doc.text}</pre><button className="mt-3 text-accent underline" aria-expanded={history} onClick={() => setHistory(v => !v)}>{t('custombot.contentHistory')}</button>{history && <ContentHistory document={doc} onChanged={async () => { const updated = await api<GraphDocument>(`/api/custombot/knowledge/documents/${id}`); setDoc(updated); onSaved(updated); }} />}</>}</>}
  </article>;
}
