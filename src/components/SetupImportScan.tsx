import { Select } from "@/components/Select";
import { useState } from "react";
import { t } from "@/lib/i18n";
import type { LocaleKey } from "@/locales";
import type { SetupDetection, SetupFolder } from "../../shared/setup-import";

const label = (key: string) => t(`settings.import.scan.${key}` as LocaleKey);
export function SetupImportScan({ detection, folders, busy, onFolders, onRefresh }: {
  detection: SetupDetection | null | undefined; folders: SetupFolder[]; busy: boolean;
  onFolders: (folders: SetupFolder[]) => void; onRefresh: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [path, setPath] = useState("");
  const [source, setSource] = useState<SetupFolder["source"]>("codex");
  const [kind, setKind] = useState<SetupFolder["kind"]>("skills");
  const [error, setError] = useState(false);
  const [tab, setTab] = useState("directory");
  const [limit, setLimit] = useState(60);
  const report = detection?.report ?? [];
  const entries = report.filter(entry => tab === "directory" ? entry.kind === "directory" : entry.status === tab);
  const pick = async () => {
    try { const selected = await window.ogb?.pickFolder?.(path); if (selected) { setPath(selected); setError(false); } }
    catch { setError(true); }
  };
  const add = () => {
    const value = path.trim();
    if (!value || !/^(?:[A-Za-z]:[\\/]|\/)/.test(value) || folders.length >= 12) { setError(true); return; }
    if (!folders.some(folder => folder.path === value && folder.source === source && folder.kind === kind)) onFolders([...folders, { path: value, source, kind }]);
    setAdding(false); setPath(""); setError(false);
  };
  return <div data-setup-scan className="mt-3 space-y-3 border-t border-hairline pt-3 text-[13px]">
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-auto font-medium">{label("title")}</span>
      <button className="ui-button" disabled={busy} onClick={onRefresh}>{label("refresh")}</button>
      <button className="ui-button" disabled={busy || folders.length >= 12} aria-expanded={adding} onClick={() => setAdding(!adding)}>{label("add")}</button>
    </div>
    {adding && <div className="space-y-3 rounded-lg border border-hairline p-3">
      <p className="text-ink-secondary">{label("hint")}</p>
      <div className="flex flex-wrap gap-3">
        <label>{label("source")}<Select className="ml-2" value={source} onChange={event => setSource(event.target.value as SetupFolder["source"])}>
          <option value="codex">Codex</option><option value="claudeCode">Claude Code</option><option value="hermes">Hermes</option><option value="openclaw">OpenClaw</option>
        </Select></label>
        <label>{label("kind")}<Select className="ml-2" value={kind} onChange={event => setKind(event.target.value as SetupFolder["kind"])}><option value="skills">{label("skillsFolder")}</option><option value="app">{label("appFolder")}</option></Select></label>
      </div>
      <div className="flex gap-2"><input aria-label={label("path")} placeholder={label("path")} className="min-w-0 flex-1 rounded border border-hairline bg-card px-2 py-1.5" value={path} onChange={event => setPath(event.target.value)} />
        {typeof window !== "undefined" && window.ogb?.pickFolder && <button className="ui-button" onClick={() => void pick()}>{label("pick")}</button>}
        <button className="ui-button" disabled={busy} onClick={add}>{label("add")}</button></div>
      {error && <p role="alert" className="text-danger">{label("error")}</p>}
    </div>}
    {folders.map((folder, index) => <div key={`${folder.path}-${index}`} className="flex items-center gap-2 text-ink-secondary"><span className="min-w-0 flex-1 break-all">{folder.path}</span><button className="ui-button shrink-0" aria-label={`${label("remove")} ${folder.path}`} disabled={busy} onClick={() => onFolders(folders.filter((_, i) => i !== index))}>{label("remove")}</button></div>)}
    {detection?.report && <>
      <div role="tablist" aria-label={label("title")} className="flex flex-wrap gap-1">
        {["directory", "ready", "imported", "skipped"].map(value => <button key={value} role="tab" aria-selected={tab === value} className={`rounded-md px-2.5 py-1.5 ${tab === value ? "bg-control font-medium text-ink" : "text-ink-secondary"}`} onClick={() => { setTab(value); setLimit(60); }}>{label(value)} · {report.filter(entry => value === "directory" ? entry.kind === "directory" : entry.status === value).length}</button>)}
      </div>
      <div role="tabpanel" className="max-h-72 overflow-y-auto rounded-lg border border-hairline px-3">
        {entries.length === 0 && <p className="py-3 text-ink-secondary">{label("none")}</p>}
        {entries.slice(0, limit).map((entry, index) => <div key={index} className="border-b border-hairline py-2.5 last:border-0">
          <div className="flex items-start justify-between gap-3"><span className="min-w-0 break-all font-medium">{entry.name ?? entry.path}</span><span className="shrink-0 text-ink-secondary">{label(entry.status)}</span></div>
          {entry.name && <div className="break-all text-xs text-ink-secondary">{entry.path}</div>}
          {entry.resolvedPath && entry.resolvedPath !== entry.path && <div className="break-all text-xs text-ink-secondary">→ {entry.resolvedPath}</div>}
          {entry.reason && <div className="mt-1 text-ink-secondary">{label(entry.reason)}</div>}
        </div>)}
        {entries.length > limit && <button className="ui-button my-2" onClick={() => setLimit(limit + 60)}>{label("more")}</button>}
      </div>
    </>}
  </div>;
}
