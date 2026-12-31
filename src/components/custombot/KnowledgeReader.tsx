import { KnowledgeText } from "./KnowledgeText";
import { DocumentEditor } from "./DocumentEditor";
import { ContentHistory } from "./ContentHistory";
import { X } from "lucide-react";
import { useEffect, useState, type ReactNode } from 'react';
import { api } from '@/state/store';
import { t } from '@/lib/i18n';
import type { GraphDocument } from './knowledge-graph';
import { KnowledgeDraft, type EditorDocument } from "./knowledge-draft";
export function KnowledgeReader({ id, onClose, onSaved, actions, status, preview }: { preview?: boolean; status?: string; actions?: ReactNode; id: string; onClose: () => void; onSaved: (doc: GraphDocument) => void }) {
  const [doc, setDoc] = useState<GraphDocument>();
  const [draft, setDraft] = useState<KnowledgeDraft>();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [writing, setWriting] = useState(false);
  const [history, setHistory] = useState(false);
  const path = `/api/custombot/knowledge/documents/${id}`;
  function fail(cause: unknown) { setError(cause instanceof Error ? cause.message : String(cause)); }

  useEffect(() => {
    // Returning to the canvas keeps the live editor and its selection. An
    // initial read-only preview has no buffer until the document is opened.
    if (draft?.id === id) return;
    let live = true;
    setDoc(undefined); setDraft(undefined); setEditing(false); setError(''); setSaved(false);
    void api<EditorDocument>(preview ? path : path + '?editor=1').then(async value => {
      if (!live) return;
      setDoc(value);
      if (preview) return;
      const buffer = KnowledgeDraft.open(value);
      setDraft(buffer);
      if (buffer.text !== null) {
        setEditing(true);
        setText(buffer.text);
        setWriting(true);
        await buffer.flush();
      }
    }).catch(cause => { if (live) fail(cause); })
      .finally(() => { if (live) setWriting(false); });
    return () => { live = false; };
  }, [path, preview]);
  const dirty = editing && text !== (draft?.original ?? doc?.text);
  function change(value: string) {
    if (!draft) return;
    setText(value); setError(''); setWriting(true);
    void draft.write(value).catch(fail).finally(() => setWriting(false));
  }

  async function save() {
    if (!doc || busy || !draft) return;
    setBusy(true); setError('');
    try {
      const updated = await draft.save(text);
      setDoc(updated);
      setEditing(false);
      setSaved(true);
      onSaved(updated);
    } catch (cause) { fail(cause); }
    finally { setBusy(false); }
  }

  async function cancel() {
    if (!draft || busy) return;
    setBusy(true);
    try {
      await draft.cancel();
      setEditing(false); setError('');
      if (draft.persistent) {
        const fresh = await api<EditorDocument>(path + '?editor=1', { cache:'no-store' });
        setDoc(fresh);
        setDraft(KnowledgeDraft.open(fresh));
      }
    } catch (cause) { fail(cause); }
    finally { setBusy(false); }
  }
  return <article className="graph-reader memory-manager-reader"><header><strong>{doc?.name ?? t('custombot.graphLoading')}</strong>{status ? <span>{status}</span> : <button className="ui-icon-button" title={t('custombot.close')} aria-label={t('custombot.close')} disabled={busy} onClick={onClose}><X size={18} aria-hidden="true" /></button>}</header>
    {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
    {doc && preview && !editing ? <pre>{doc.text.slice(0, 320)}</pre> : doc && <><div className="knowledge-editor-actions">{editing?<><button disabled={busy || !text.trim() || !dirty} onClick={() => void save()}>{t('common.save')}</button><button disabled={busy} onClick={() => void cancel()}>{t('common.cancel')}</button>
    {draft?.persistent && !error && draft.text !== null && <span data-knowledge-draft={writing ? 'pending' : 'stored'} role="status">{t('template.status.draft')} · {writing ? t('common.saving') : t('custombot.memorySaved')}</span>}</>:<><button disabled={busy} onClick={() => { if (draft && draft.text === null) draft.original = doc.text; setText(draft?.text ?? doc.text); setEditing(true); setSaved(false); }}>{t('custombot.editContent')}</button>{actions}{saved && <span role="status">{t('custombot.memorySaved')}</span>}</>}</div>
    <p className="text-xs text-ink-secondary">{t('custombot.knowledgeImpact')}</p>
    {editing?<DocumentEditor aria-label={t('custombot.memoryContent')} value={text} disabled={busy} onChange={event => change(event.target.value)}/>:<><KnowledgeText text={doc.text} /><button className="mt-3 text-accent underline" aria-expanded={history} onClick={() => setHistory(v => !v)}>{t('custombot.contentHistory')}</button>{history && <ContentHistory document={doc} onChanged={async () => { const updated = await api<GraphDocument>(`/api/custombot/knowledge/documents/${id}`); setDoc(updated); onSaved(updated); }} />}</>}</>}
  </article>;
}
