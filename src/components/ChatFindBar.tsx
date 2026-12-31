import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";

import { MessageSearchPreview } from "./MessageSearchPreview";
import { t } from "@/lib/i18n";
import { imeComposing } from "@/lib/send-key";
import type { SearchHit } from "@/lib/search-hit";
import { api } from "@/state/store";

export function ChatFindBar({ threadId, onClose, inForkPanel = false }: { threadId: string; onClose: () => void; inForkPanel?: boolean }) {
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    setError(false);
    setHits([]);
    setIndex(0);
    setLoading(!!trimmed);
    if (!trimmed) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = window.setTimeout(() => {
      void api(`/api/search?q=${encodeURIComponent(trimmed)}&limit=100&threadId=${encodeURIComponent(threadId)}`, { signal })
        .then(body => {
          if (!signal.aborted) setHits(Array.isArray(body?.hits)
            ? body.hits.filter((hit: SearchHit) => hit.threadId === threadId) : []);
        })
        .catch(() => { if (!signal.aborted) setError(true); })
        .finally(() => { if (!signal.aborted) setLoading(false); });
    }, 180);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [query, threadId]);

  const hit = hits[index];
  const move = (delta: number) => {
    if (hits.length) setIndex(previous => (previous + delta + hits.length) % hits.length);
  };

  return (
    <div className="relative z-20 w-full px-5 pb-2">
      <div className="flex items-center gap-1.5 rounded-xl border border-hairline/50 bg-panel px-2 py-1.5 shadow-sm focus-within:border-focus">
        <Search size={15} className="shrink-0 text-ink-secondary" />
        <input
          ref={inputRef}
          dir="auto"
          value={query}
          onChange={(event) => { setHits([]); setQuery(event.target.value); }}
          onKeyDown={(event) => {
            if (imeComposing(event.nativeEvent)) { event.stopPropagation(); return; }
            if (event.key === "Escape") {
              event.preventDefault();
              onClose();
            } else if (event.key === "Enter") {
              event.preventDefault();
              move(event.shiftKey ? -1 : 1);
            }
          }}
          placeholder={t("chat.find.placeholder")}
          aria-label={t("chat.find.placeholder")}
          className="min-w-0 flex-1 bg-transparent px-1 text-[13px] text-ink outline-none placeholder:text-ink-tertiary"
        />
        <span className="min-w-[58px] text-right text-[12px] tabular-nums text-ink-secondary">
          {error ? t("chat.find.failed") : loading
            ? t("chat.find.searching")
            : query.trim()
              ? hits.length
                ? t("chat.find.position", { index: index + 1, count: hits.length })
                : t("chat.find.noResults")
              : ""}
        </span>
        <button
          type="button"
          onClick={() => move(-1)}
          disabled={!hits.length}
          aria-label={t("chat.find.previous")}
          className="rounded-md p-1 text-ink-secondary hover:bg-raised hover:text-ink disabled:opacity-30"
        >
          <ChevronUp size={15} />
        </button>
        <button
          type="button"
          onClick={() => move(1)}
          disabled={!hits.length}
          aria-label={t("chat.find.next")}
          className="rounded-md p-1 text-ink-secondary hover:bg-raised hover:text-ink disabled:opacity-30"
        >
          <ChevronDown size={15} />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("chat.find.close")}
          className="rounded-md p-1 text-ink-secondary hover:bg-raised hover:text-ink"
        >
          <X size={15} />
        </button>
      </div>
      {hit && hit.threadId === threadId && <div className="absolute inset-x-5 top-full">
        <MessageSearchPreview key={hit.messageId} hit={hit} fork={inForkPanel} onReturn={onClose} onOpen={onClose} />
      </div>}
    </div>
  );
}
