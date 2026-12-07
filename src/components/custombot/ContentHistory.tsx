import { useEffect, useState } from "react";
import { api } from "@/state/store";
import { t } from "@/lib/i18n";
import { lineDiff } from "../../../shared/line-diff";

type Entry = { id: string; at: number; canRevert: boolean | number; beforeText?: string; path?: string; actor?: string; via?: string; diff?: string };
/** Uses the existing memory journal and knowledge store; never sends content to a bot. */
export function ContentHistory({ document, botId, onChanged }: { document?: { id: string; text: string; name?: string }; botId?: string; onChanged: () => void | Promise<void> }) {
  const [entries, setEntries] = useState<Entry[]>([]), [error, setError] = useState("");
  const [busy, setBusy] = useState(false), [revision, setRevision] = useState(0);
  const endpoint = document ? `/api/custombot/knowledge/documents/${document.id}/history` : `/api/bots/${botId}/memory/journal`;
  useEffect(() => {
    let live = true; setBusy(true); setEntries([]); setError("");
    void api<{ entries: Entry[] }>(document ? `${endpoint}?summary=1` : endpoint).then(value => { if (live) setEntries(value.entries); }).catch(e => { if (live) setError(String(e)); }).finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [endpoint, revision, !!document]);
  async function undo(entry: Entry) {
    setBusy(true); setError("");
    try {
      await api(document ? endpoint : `${endpoint}/${entry.id}/revert`, { method: "POST", ...(document ? { body: JSON.stringify({ revision: entry.id, expectedText: document.text }) } : {}) });
      await onChanged(); setRevision(v => v + 1);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }
  return <section className="mt-3 space-y-2" aria-label={t("custombot.contentHistory")}>
    <p className="text-xs text-ink-secondary">{t(document ? "custombot.knowledgeImpact" : "custombot.memoryImpact")}</p>
    {error && <p role="alert">{error}</p>}
    {!busy && entries.length === 0 && <p>{t("memory.noChanges")}</p>}
    {entries.map(entry => <div key={entry.id} className="rounded-lg border border-ink/10 p-3">
      <p className="break-all text-xs">{new Date(entry.at).toLocaleString()} · {entry.path ?? document?.name ?? document?.id}{entry.actor ? ` · ${entry.actor} / ${entry.via}` : ""}</p>
      {document ? <RevisionDiff key={`${endpoint}/${entry.id}`} endpoint={`${endpoint}/${entry.id}`} /> : <details><summary>{t("memory.showChanged")}</summary><pre className="max-h-64 overflow-auto whitespace-pre-wrap">{entry.diff ?? entry.beforeText}</pre></details>}
      <button disabled={busy || !entry.canRevert} className="mt-2 text-accent underline disabled:opacity-50" onClick={() => void undo(entry)}>{t("memory.undo")}</button>
    </div>)}
  </section>;
}

function RevisionDiff({ endpoint }: { endpoint: string }) {
  const [open, setOpen] = useState(false), [content, setContent] = useState<string>(), [error, setError] = useState("");
  useEffect(() => {
    if (!open || content !== undefined) return;
    let live = true; setError("");
    void api<{ beforeText: string; afterText: string }>(endpoint).then(value => {
      const text = value.beforeText.length + value.afterText.length <= 32768
        ? `${t("custombot.historyDiffLegend")}\n${lineDiff(value.beforeText, value.afterText).join("\n")}`
        : `${t("custombot.historyBefore")}\n${value.beforeText}\n\n${t("custombot.historyAfter")}\n${value.afterText}`;
      if (live) setContent(text);
    }).catch(e => { if (live) setError(String(e)); });
    return () => { live = false; };
  }, [endpoint, open, content]);
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{t("memory.showChanged")}</summary>
    {error ? <p role="alert">{error}</p> : <pre aria-busy={content === undefined} className="max-h-64 overflow-auto whitespace-pre-wrap">{content ?? "…"}</pre>}
  </details>;
}
