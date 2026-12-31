import { useEffect, useState, type ReactNode } from "react";
import { BookOpen } from "lucide-react";
import { api, ApiError } from "@/state/api";
import { t } from "@/lib/i18n";
import { KNOWLEDGE_DOCUMENTS, type KnowledgeSource } from "../../../shared/knowledge-citation";
import { Dialog } from "./Dialog";
import { KnowledgeText } from "./KnowledgeText";

type Citation = { id: string; passage?: string };

export function KnowledgeCitation({ id, passage, children }: Citation & { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" data-knowledge-citation={id} aria-haspopup="dialog"
      title={t("custombot.citeOpen")} onClick={() => setOpen(true)}
      className="max-w-full rounded text-left text-accent underline underline-offset-2 [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-focus">
      <BookOpen size={14} aria-hidden="true" className="mr-1 inline-block align-text-bottom" />{children}
    </button>
    {open && <SourceReader key={id + ":" + (passage ?? "")} id={id} passage={passage} close={() => setOpen(false)} />}
  </>;
}

// Read saved source text only. Opening a reference must never display or replace an unsaved editor draft.
function SourceReader({ id, passage, close }: Citation & { close: () => void }) {
  const [doc, setDoc] = useState<KnowledgeSource>();
  const [error, setError] = useState<number>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    setError(undefined);
    const params = new URLSearchParams({ citation: "1" });
    if (passage) params.set("passage", passage);
    void api<KnowledgeSource>(KNOWLEDGE_DOCUMENTS + id + "?" + params, { signal: request.signal }).then(value => {
      if (value.id !== id || typeof value.text !== "string") throw new Error("Missing knowledge source");
      if (!request.signal.aborted) setDoc(value);
    }).catch(reason => {
      if (!request.signal.aborted) setError(reason instanceof ApiError ? reason.status : 0);
    });
    return () => request.abort();
  }, [id, passage, attempt]);
  return <Dialog title={t("custombot.citeSource")} onClose={close}>
    <article data-knowledge-reader={id} aria-busy={!doc && error === undefined}>
      {error !== undefined ? <div role="alert" className="text-sm">
        {t(error === 404 ? "custombot.citeMissing" : error === 403 ? "custombot.citeDenied" : "custombot.citeError")}
        <button type="button" className="ml-2 text-accent underline" onClick={() => setAttempt(n => n + 1)}>{t("custombot.citeRetry")}</button>
      </div> : doc ? <>
        <div dir="auto" className="text-xs text-ink-secondary [overflow-wrap:anywhere]">{doc.libraryName}</div>
        <h3 dir="auto" className="my-1 font-semibold [overflow-wrap:anywhere]">{doc.name}</h3>
        {passage && !doc.passage && <p role="status" className="mb-2 text-sm text-ink-secondary">{t("custombot.citeChanged")}</p>}
        <div tabIndex={0} role="region" aria-label={doc.name} className="mt-3 max-h-[52vh] overflow-y-auto overscroll-contain rounded-lg bg-inset p-4 text-sm leading-6">
          <KnowledgeText text={doc.text} passage={doc.passage} />
        </div>
      </> : <p role="status">{t("custombot.citeLoading")}</p>}
    </article>
  </Dialog>;
}
