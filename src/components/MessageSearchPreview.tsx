import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { GitBranch, ArrowLeft, ArrowRight } from "lucide-react";
import { formatTime, type Message } from "@/state/store";
import { useStoreRef } from "@/state/store-ref";
import { useShowThreads } from "@/lib/thread-preferences";
import { t } from "@/lib/i18n";
import { continueSearchBranch, openSearchConversation, readSearchContext, type SearchWindow } from "@/lib/search-context";
import type { SearchHit } from "@/lib/search-hit";

function excerpt(row: Message) {
  return [row.text, row.tool?.name, row.tool?.input, row.tool?.output, ...(row.attachments ?? []).map(file => file.kind === "audio" ? file.text : file.name)]
    .filter(Boolean).join("\n");
}

function matched(text: string, hit: SearchHit) {
  const query = hit.snippet.slice(hit.matchStart, hit.matchStart + hit.matchLength);
  if (!query) return text;
  const start = text.toLowerCase().indexOf(query.toLowerCase());
  if (start < 0) return text;
  return <>{text.slice(0, start)}<mark className="rounded-sm bg-accent/25 px-0.5 text-ink" data-search-match>
    {text.slice(start, start + query.length)}</mark>{text.slice(start + query.length)}</>;
}

type Props = {
  hit: SearchHit;
  fork?: boolean;
  global?: boolean;
  onReturn(): void;
  onOpen(): void;
};

/** Keep the actual scroller, composer, unread state and selected branch mounted behind this read-only view. */
export function MessageSearchPreview({ hit, fork = false, global = false, onReturn, onOpen }: Props) {
  const store = useStoreRef();
  const threadsShown = useShowThreads();
  const [preview, setPreview] = useState<SearchWindow>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const active = useRef<AbortController | null>(null);
  const busy = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLElement>(null);
  useEffect(() => {
    const request = new AbortController();
    active.current = request;
    setError("");
    setPreview(undefined);
    void readSearchContext(hit, store.state(), fork, request.signal).then(page => {
      if (!request.signal.aborted) setPreview(page);
    }).catch(() => {
      if (!request.signal.aborted) setError(t("chat.find.unavailable"));
    });
    return () => request.abort();
    // The chat may receive new messages. They must not reset a reader's place.
  }, [hit, fork, attempt]);

  useLayoutEffect(() => {
    const list = scroller.current, row = target.current;
    if (!list || !row) return;
    const anchor = row.querySelector("[data-search-match]") ?? row;
    const bounds = anchor.getBoundingClientRect();
    list.scrollTop += bounds.top - list.getBoundingClientRect().top - Math.max(8, (list.clientHeight - bounds.height) / 2);
  }, [preview]);

  const other = preview && !preview.onActivePath && Boolean(hit.botId);
  const open = async () => {
    const signal = active.current?.signal;
    if (!preview || !signal || signal.aborted || busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      if (other) await continueSearchBranch(hit, preview, store.state, store.dispatch, fork, signal);
      if (signal.aborted) return;
      if (global) openSearchConversation(hit, store.state(), store.dispatch, threadsShown);
      onOpen();
    } catch (reason) {
      if (!signal.aborted) setError(reason instanceof Error ? reason.message : t("chat.find.unavailable"));
    } finally {
      busy.current = false;
      if (!signal.aborted) setSaving(false);
    }
  };

  return (
    <section data-search-preview aria-label={t("search.context")} aria-busy={!preview && !error || saving}
      className="flex max-h-[min(54vh,520px)] min-h-0 flex-col overflow-hidden rounded-xl border border-hairline/60 bg-panel text-ink shadow-lg">
      <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-hairline/40 px-3 py-2 text-xs">
        <button type="button" data-search-return onClick={onReturn} disabled={saving}
          className="flex items-center gap-1 rounded-md px-1.5 py-1 text-accent hover:bg-raised disabled:opacity-50">
          <ArrowLeft size={14} />{t(global ? "search.backToResults" : "search.backToPlace")}
        </button>
        <span className="order-last min-w-0 grow basis-32 truncate text-ink-secondary" title={hit.task ?? hit.name}>{hit.task ?? hit.name}</span>
        <span className="ml-auto flex items-center gap-1 font-medium">
          {other && <GitBranch size={13} />}{t(other ? "search.branchPreview" : "search.context")}
        </span>
      </header>
      {error && <div role="alert" className="flex items-center justify-between gap-2 p-3 text-sm text-danger">
        <span>{error}</span><button type="button" className="shrink-0 text-accent" onClick={() => setAttempt(n => n + 1)}>{t("search.reloadContext")}</button>
      </div>}
      {!preview && !error && <div className="p-4 text-sm text-ink-secondary">{t("chat.find.searching")}</div>}
      {preview && <div ref={scroller} tabIndex={0} className="min-h-0 overflow-y-auto overscroll-contain px-2 py-1">
        {preview.messages.map(row => {
          const current = row.id === hit.messageId;
          const text = excerpt(row) || (current ? hit.snippet : "");
          if (!text && !current) return null;
          return <article key={row.id} ref={current ? target : undefined} data-search-target={current ? row.id : undefined}
            className={current ? "my-1 rounded-lg border border-accent/40 bg-accent/5 px-3 py-2" : "border-b border-hairline/30 px-3 py-2 last:border-0"}>
            <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-ink-secondary">
              <span className="truncate font-medium">{row.role === "user" ? t("chat.you") : row.from?.name ?? hit.name}</span>
              <time className="shrink-0">{formatTime(row.at)}</time>
            </div>
            <div dir="auto" className="whitespace-pre-wrap break-words text-[13px] leading-relaxed [overflow-wrap:anywhere]">
              {current ? matched(text, hit) : text.length > 800 ? <details><summary>{text.slice(0, 220)}…</summary>{text}</details> : text}
            </div>
          </article>;
        })}
      </div>}
      {preview && (other || global) && <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-hairline/40 px-3 py-2">
        {other && <p className="min-w-0 grow basis-36 text-xs text-ink-secondary">{t("search.branchNotice")}</p>}
        <button type="button" data-search-continue={other ? "" : undefined} disabled={saving || !!error}
          className="flex shrink-0 items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-[13px] font-medium text-white disabled:opacity-50"
          onClick={() => void open()}>
          {t(other ? "search.continueBranch" : "search.openConversation")}<ArrowRight size={14} />
        </button>
      </footer>}
    </section>
  );
}
