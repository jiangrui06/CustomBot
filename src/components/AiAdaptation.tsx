import { Select } from "@/components/Select";
import { useEffect, useRef, useState } from "react";
import { api } from "@/state/store";
import { useStoreActions } from "@/state/store-select";
import { t } from "@/lib/i18n";
import { ZCODE_ICON } from "../../shared/zcode-icon";
import type { AiCandidate, AiManualInput } from "../../shared/ai-adaptation";

const field = "w-full rounded-lg border border-ink/20 bg-panel p-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent";
const button = "rounded-full bg-accent/10 px-4 py-2 text-sm text-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent";
export function AiAdaptation({ onConfigure, onBrowse }: { onBrowse?: () => void; onConfigure?: (instanceId: string) => void }) {
  const { refreshInstances, dispatch } = useStoreActions();
  const [rows, setRows] = useState<AiCandidate[] | null>(null);
  const [scannedFolder, setScannedFolder] = useState("");
  const [query, setQuery] = useState("");
  const [drivers, setDrivers] = useState<{ id: string; name: string }[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [names, setNames] = useState<Record<string, string>>({});
  const [models, setModels] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, string>>({});
  const [verified, setVerified] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const [manual, setManual] = useState<AiManualInput>({ name: "", driver: "customAcp", cli: "", model: "", url: "", key: "" });
  const [environment, setEnvironment] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!manualOpen || drivers.length) return;
    const stop = new AbortController();
    void api<{ drivers: typeof drivers }>("/api/ai-adaptation?drivers=1", { signal: stop.signal }).then(data => setDrivers(data.drivers)).catch(e => { if (!stop.signal.aborted) setError(e instanceof Error ? e.message : String(e)); });
    return () => stop.abort();
  }, [manualOpen, drivers.length]);
  const scan = async (chooseFolder = false) => {
    setBusy(true); setError("");
    const stop = new AbortController(); controller.current = stop;
    try {
      const folder = chooseFolder ? await window.ogb?.pickFolder?.() : undefined;
      if (chooseFolder && !folder) return;
      const data = await api<{ candidates: AiCandidate[]; drivers: typeof drivers }>("/api/ai-adaptation" + (folder ? "?folder=" + encodeURIComponent(folder) : ""), { signal: stop.signal, timeoutMs: 20000 });
      setScannedFolder(folder || ""); setQuery(""); setRows([...data.candidates].sort((a, b) => Number(b.selectable) - Number(a.selectable))); setDrivers(data.drivers); setSelected(new Set()); setResults({}); setVerified(new Set());
    } catch (e) { if (!stop.signal.aborted) setError(String(e instanceof Error ? e.message : e)); }
    finally { setBusy(false); controller.current = null; }
  };
  const run = async (items: Array<{ id: string; body: object }>) => {
    setBusy(true); setError("");
    const stop = new AbortController(); controller.current = stop;
    try {
      for (const item of items) {
        if (stop.signal.aborted) break;
        setResults(old => ({ ...old, [item.id]: t("adapt.checking") }));
        setVerified(old => { const next = new Set(old); next.delete(item.id); return next; });
        try {
          const response = await api("/api/ai-adaptation", { method: "POST", body: JSON.stringify(item.body), signal: stop.signal, timeoutMs: 720000 });
          dispatch({ type: "botPatched", bot: response.bot });
          setVerified(old => new Set([...old, item.id]));
          setResults(old => ({ ...old, [item.id]: t(response.existing ? "adapt.existing" : "adapt.created", { name: response.bot.name }) }));
          setSelected(old => { const next = new Set(old); next.delete(item.id); return next; });
          if (item.id === "manual") { setManual(old => ({ ...old, key: "" })); setEnvironment(""); }
        } catch (e) {
          setResults(old => ({ ...old, [item.id]: stop.signal.aborted ? t("adapt.cancelled") : `${t("adapt.failed")} ${e instanceof Error ? e.message : String(e)}` }));
        }
      }
      void refreshInstances();
    } finally { setBusy(false); controller.current = null; }
  };
  const addManual = () => {
    let env: Record<string, string> | undefined;
    try {
      if (environment.trim()) {
        const value: unknown = JSON.parse(environment);
        if (!value || typeof value !== "object" || Array.isArray(value) || Object.values(value).some(v => typeof v !== "string")) throw Error();
        env = value as Record<string, string>;
      }
    } catch { setError(t("adapt.envInvalid")); return; }
    const value = manual.driver === "openai-compat" ? { name: manual.name, driver: manual.driver, url: manual.url, key: manual.key, model: manual.model } : { name: manual.name, driver: manual.driver, cli: manual.cli, environment: env };
    void run([{ id: "manual", body: { manual: value, name: manual.name, model: manual.model || undefined } }]);
  };
  return <section aria-label={t("adapt.title")} className="mx-4 rounded-2xl border border-ink/10 bg-panel p-4">
    <h2 className="font-semibold text-ink">{t("adapt.title")}</h2>
    <p className="mt-1 text-sm text-ink-secondary">{t("adapt.coverage")}</p>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50" disabled={busy} onClick={() => void scan()}>{t("adapt.scan")}</button>
      {window.ogb?.pickFolder && !window.ogb.remoteClient?.active && <button className={button} disabled={busy} onClick={() => void scan(true)}>{t("adapt.folder")}</button>}
      <button className={button} disabled={busy} onClick={() => setManualOpen(v => !v)} aria-expanded={manualOpen}>{t("adapt.manual")}</button>
      {onBrowse && <button className="text-sm text-accent underline" disabled={busy} onClick={onBrowse}>{t("adapt.browse")}</button>}
      {busy && <button className={button} onClick={() => controller.current?.abort()}>{t("adapt.cancel")}</button>}
    </div>
    <p className="mt-2 text-xs text-ink-secondary">{t("adapt.cost")}</p>
    {busy && <p role="status" className="mt-2 text-sm">{t("adapt.working")}</p>}
    {error && <p role="alert" className="mt-2 break-words text-sm text-danger">{error}</p>}
    {scannedFolder && <p className="mt-2 break-all text-xs text-ink-secondary">{t("adapt.folder")} · {scannedFolder}</p>}
    {rows?.length === 0 && <p className="mt-3 text-sm">{t("adapt.empty")}</p>}
    {Boolean(rows?.length) && <input aria-label={t("adapt.searchProviders")} placeholder={t("adapt.searchProviders")} className={`${field} mt-3`} value={query} onChange={e => setQuery(e.target.value)} />}
    {rows?.filter(row => row.name.toLowerCase().includes(query.trim().toLowerCase())).map(row => <div key={row.id} className="mt-3 min-w-0 border-t border-ink/10 pt-3">
      <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" disabled={busy || !row.selectable} checked={selected.has(row.id)} onChange={e => setSelected(old => { const next = new Set(old); if (e.target.checked) next.add(row.id); else next.delete(row.id); return next; })} />{row.experimentalAdapter === "zcode" && <img src={ZCODE_ICON.dataUrl} alt="" width={24} height={24} />}{row.name}</label>
      {row.location && <p className="mt-1 break-all text-xs text-ink-secondary">{row.location}</p>}
      {row.installsRuntime && <p className="mt-1 text-xs text-ink-secondary">{t("adapt.installRuntime")}</p>}
      {row.experimentalAdapter === "zcode" && <p className="mt-1 text-xs text-ink-secondary">{t("adapt.zcodeExperimental")}</p>}
      <p className="mt-1 text-xs text-ink-secondary">{t(verified.has(row.id) ? "adapt.verified" : row.selectable ? (row.source === "provider" ? "adapt.configuredService" : "adapt.unverified") : row.reason === "no-models" ? "adapt.noModels" : row.reason === "needs-sign-in" ? "adapt.needsSignIn" : row.reason === "needs-setup" ? "adapt.needsSetup" : row.reason === "managed-provider" ? "adapt.managed" : "adapt.missing")}</p>
      {row.name === "Trae CLI" && <p className="mt-1 text-xs text-ink-secondary">{t("adapt.traeCli")}</p>}
      {row.setupInstanceId && onConfigure && <button type="button" className="mt-2 text-sm text-accent underline" onClick={() => onConfigure(row.setupInstanceId!)}>{t("adapt.configureProvider")}</button>}
      {selected.has(row.id) && <div className="mt-2 grid gap-2 sm:grid-cols-2"><label className="text-sm">{t("adapt.botName")}<input className={field} disabled={busy} value={names[row.id] ?? row.name} onChange={e => setNames(v => ({ ...v, [row.id]: e.target.value }))} /></label><label className="text-sm">{t("adapt.model")}<input className={field} disabled={busy} value={models[row.id] ?? ""} placeholder={t("adapt.defaultModel")} onChange={e => setModels(v => ({ ...v, [row.id]: e.target.value }))} list={`models-${row.id}`} /><datalist id={`models-${row.id}`}>{row.models?.map(model => <option key={model} value={model} />)}</datalist></label></div>}
      {results[row.id] && <p role="status" className="mt-2 break-words text-sm">{results[row.id]}</p>}
    </div>)}
    {Boolean(rows?.length) && <button className={`${button} mt-3`} disabled={busy || selected.size === 0 || [...selected].some(id => names[id] !== undefined && !names[id].trim())} onClick={() => void run(rows!.filter(row => selected.has(row.id)).map(row => ({ id: row.id, body: { candidateId: row.id, name: names[row.id] ?? row.name, model: models[row.id] || undefined } })))}>{t("adapt.createSelected", { count: selected.size })}</button>}
    {manualOpen && <form className="mt-4 grid min-w-0 gap-3 border-t border-ink/10 pt-4" onSubmit={e => { e.preventDefault(); addManual(); }}>
      <label className="text-sm">{t("adapt.botName")}<input required maxLength={80} className={field} disabled={busy} value={manual.name} onChange={e => setManual(v => ({ ...v, name: e.target.value }))} /></label>
      <label className="text-sm">{t("adapt.type")}<Select className="w-full" disabled={busy} value={manual.driver} onChange={e => setManual(v => ({ ...v, driver: e.target.value }))}><option value="customAcp">{t("adapt.acp")}</option><option value="openai-compat">{t("adapt.api")}</option>{drivers.filter(d => !["customAcp", "openai-compat"].includes(d.id)).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></label>
      {manual.driver === "openai-compat" ? <><label className="text-sm">{t("adapt.url")}<input required type="url" className={field} disabled={busy} value={manual.url} placeholder="http://127.0.0.1:1234/v1" onChange={e => setManual(v => ({ ...v, url: e.target.value }))} /></label><label className="text-sm">{t("adapt.key")}<input type="password" autoComplete="off" className={field} disabled={busy} value={manual.key} onChange={e => setManual(v => ({ ...v, key: e.target.value }))} /></label></> : <><label className="text-sm">{t("adapt.command")}<input required className={field} disabled={busy} value={manual.cli} placeholder={'"C:\\Tools\\agent.exe" --acp'} onChange={e => setManual(v => ({ ...v, cli: e.target.value }))} /></label><p className="text-xs text-ink-secondary">{t("adapt.cliHelp")}</p><details><summary className="cursor-pointer text-sm">{t("adapt.advanced")}</summary><label className="text-sm">{t("adapt.environment")}<textarea className={field} disabled={busy} value={environment} onChange={e => setEnvironment(e.target.value)} placeholder={'{"MY_AGENT_TOKEN":"…"}'} /></label></details></>}
      <label className="text-sm">{t("adapt.model")}<input required={manual.driver === "openai-compat"} className={field} disabled={busy} value={manual.model} placeholder={t("adapt.defaultModel")} onChange={e => setManual(v => ({ ...v, model: e.target.value }))} /></label>
      <button type="submit" className={button} disabled={busy}>{t("adapt.createManual")}</button>
      {results.manual && <p role="status" className="break-words text-sm">{results.manual}</p>}
    </form>}
  </section>;
}
