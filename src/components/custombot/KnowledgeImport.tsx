import { Upload } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { randomUuid } from "@/lib/random-uuid";
import { ApiError } from "@/state/api";
import { api } from "@/state/store";
import { Dialog, field, primary } from "./Dialog";
import { documentReceipt } from "./knowledge-submission";

const labels = {
  pending: "custombot.importPending",
  unconfirmed: "custombot.importUnconfirmed",
  created: "custombot.importCreated",
  renamed: "custombot.importRenamed",
  overwritten: "custombot.importOverwritten",
  skipped: "custombot.importSkipped",
  failed: "custombot.importFailed",
  conflict: "custombot.importConflict",
} as const;
type Entry = {
  file: File;
  name: string;
  status: keyof typeof labels;
  version?: string;
  requestId?: string;
  detail?: string;
};

async function importOne(library: string, file: File, name: string, expectedVersion?: string): Promise<Entry> {
  let requestId: string | undefined;
  try {
    if (file.size > 512 * 1024) throw new Error(t("custombot.fileTooLarge", { name: file.name }));
    if (!/\.(txt|md|markdown)$/i.test(name) || name.length > 240 || /[/\\]/.test(name)) throw new Error(t("custombot.importBadName"));
    const bytes = await file.arrayBuffer();
    let text: string;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new Error(t("custombot.importBadEncoding"));
    }
    if (!text.trim() || text.includes("\0")) throw new Error(t("custombot.importBadContent"));
    requestId = randomUuid();
    const result = await api<{ id: string }>("/api/custombot/knowledge/" + encodeURIComponent(library), {
      method: "POST", body: JSON.stringify({ name, text, overwrite: !!expectedVersion, expectedVersion, requestId }),
    });
    if (!result?.id) throw new Error(t("custombot.importUnconfirmed"));
    return savedEntry(file, name, expectedVersion);
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      const body = error.body;
      if (!expectedVersion && body?.code === "knowledge_conflict" && typeof body.version === "string") {
        return { file, name, status: "conflict", version: body.version };
      }
      return { file, name, status: "failed", detail: t("custombot.importChanged") };
    }
    if (requestId && !(error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 408)) {
      return checkReceipt(library, file, name, expectedVersion, requestId);
    }
    return { file, name, status: "failed", detail: error instanceof Error ? error.message : String(error) };
  }
}

function savedEntry(file: File, name: string, version?: string): Entry {
  return { file, name, status: version ? "overwritten" : name === file.name ? "created" : "renamed" };
}

// A lost reply says nothing about the write. Check the exact submission,
// never a name match, and never replay a potentially destructive overwrite.
async function checkReceipt(library: string, file: File, name: string, version: string | undefined, requestId: string): Promise<Entry> {
  if (await documentReceipt(library, requestId)) return savedEntry(file, name, version);
  return { file, name, version, requestId, status: "unconfirmed" };
}

type Props = {
  library?: { id: string; name: string; deleted?: number };
  busy: boolean;
  run(action: () => Promise<void>): Promise<void>;
};

export function KnowledgeImport({ library, busy, run }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const locked = useRef(false);
  const active = useRef(false);
  const [rows, setRows] = useState<Entry[]>([]);
  // The parent keys this control by library id. Never continue an abandoned batch in a new library.
  useLayoutEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  function replace(index: number, row: Entry) {
    setRows(previous => previous.map((item, i) => i === index ? row : item));
  }

  function submit(work: { index: number; row: Entry }[]) {
    if (busy || locked.current || !library || library.deleted) return;
    locked.current = true;
    // Sequential reads bound memory usage. Each file returns its own result even on failure,
    // so the parent's normal refresh runs for partial and ambiguous writes too.
    void run(async () => {
      for (const { index, row } of work) {
        if (!active.current) break;
        const result = row.status === "unconfirmed" && row.requestId
          ? await checkReceipt(library.id, row.file, row.name, row.version, row.requestId)
          : await importOne(library.id, row.file, row.name, row.version);
        if (active.current) replace(index, result);
      }
    }).finally(() => { locked.current = false; });
  }

  const conflicts = rows.filter(row => row.status === "conflict").length;
  const waiting = conflicts + rows.filter(row => row.status === "unconfirmed").length;
  const failed = rows.filter(row => row.status === "failed").length;
  const skipped = rows.filter(row => row.status === "skipped").length;
  const saved = rows.filter(row => ["created", "renamed", "overwritten"].includes(row.status)).length;
  const disabled = !library || !!library.deleted || busy;
  return <>
    <button title={t("custombot.import")} aria-label={t("custombot.import")} disabled={disabled}
      onClick={() => input.current?.click()}><Upload size={17}/></button>
    <input ref={input} type="file" hidden multiple disabled={disabled} accept=".txt,.md,.markdown" onChange={event => {
      const files = Array.from(event.target.files ?? []);
      event.target.value = "";
      if (!files.length || disabled || locked.current) return;
      const entries: Entry[] = files.map(file => ({ file, name: file.name, status: "pending" }));
      setRows(entries);
      submit(entries.map((row, index) => ({ row, index })));
    }}/>
    {rows.length > 0 && <Dialog title={t("custombot.importTitle")} busy={busy} onClose={() => setRows([])}>
      <div data-knowledge-import className="text-sm">
        <div className="truncate font-medium" title={library?.name}>{library?.name}</div>
        <p className="mt-1 text-ink-secondary" role="status">
          {t("custombot.importSummary", { saved, failed, skipped, waiting })}
        </p>
        {conflicts > 0 && <p className="mt-2 text-ink-secondary">{t("custombot.importHint")}</p>}
        <ol className="mt-3 max-h-[48vh] divide-y divide-hairline overflow-y-auto overscroll-contain">
          {rows.map((row, index) => <li key={index} data-import-status={row.status} className="py-3 pr-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="min-w-0 [overflow-wrap:anywhere]" dir="auto">
                {row.file.name}{row.file.name !== row.name ? " → " + row.name : ""}
              </span>
              <span className={row.status === "failed" ? "text-danger" : "text-ink-secondary"}>{t(labels[row.status])}</span>
            </div>
            {row.detail && <p className="mt-1 text-xs text-danger [overflow-wrap:anywhere]">{row.detail}</p>}
            {row.status === "unconfirmed" && <button type="button" data-import-check disabled={busy}
              className="mt-1 text-accent underline" onClick={() => submit([{ index, row }])}>{t("remote.checkAgain")}</button>}
            {row.status === "conflict" && <Conflict key={row.name} row={row} busy={busy}
              skip={() => replace(index, { ...row, status: "skipped" })}
              submit={item => submit([{ index, row: item }])}/>}
          </li>)}
        </ol>
        <div className="mt-4 flex justify-end">
          <button type="button" className={primary} disabled={busy} onClick={() => setRows([])}>
            {t(busy ? "custombot.importPending" : conflicts ? "custombot.importSkipRemaining" : "custombot.close")}
          </button>
        </div>
      </div>
    </Dialog>}
  </>;
}

function Conflict({ row, busy, skip, submit }: {
  row: Entry; busy: boolean; skip(): void; submit(row: Entry): void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(() => row.name.replace(/(\.[^.]+)$/, " (2)$1"));
  const button = "rounded-lg border border-hairline px-3 py-1.5 hover:bg-raised disabled:opacity-40";
  if (editing) return <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={event => {
    event.preventDefault();
    if (!busy && name.trim() && name.trim() !== row.name) submit({ ...row, name: name.trim(), version: undefined });
  }}>
    <input autoFocus required className={field} maxLength={240} value={name} disabled={busy}
      aria-label={t("custombot.documentName")} onChange={event => setName(event.target.value)}/>
    <button type="button" className={button} disabled={busy} onClick={() => setEditing(false)}>{t("common.cancel")}</button>
    <button data-import-save className={primary} disabled={busy || !name.trim() || name.trim() === row.name}>{t("custombot.importAs")}</button>
  </form>;
  return <div className="mt-2 flex flex-wrap gap-2">
    <button type="button" data-import-skip disabled={busy} className={button} onClick={skip}>{t("custombot.importSkip")}</button>
    <button type="button" data-import-rename disabled={busy} className={button} onClick={() => setEditing(true)}>{t("custombot.importRename")}</button>
    <button type="button" data-import-overwrite disabled={busy} className={button + " text-danger"} onClick={() => submit(row)}>{t("custombot.importOverwrite")}</button>
  </div>;
}
