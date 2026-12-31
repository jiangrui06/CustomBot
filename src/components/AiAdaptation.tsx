import { Select } from "@/components/Select";
import { useEffect, useRef, useState } from "react";
import { api } from "@/state/store";
import { useStoreActions } from "@/state/store-select";
import { t } from "@/lib/i18n";
import { randomUuid } from "@/lib/random-uuid";
import { ZCODE_ICON } from "../../shared/zcode-icon";
import { LocalAiApps } from "./LocalAiApps";
import { verificationVerdict, type AiCandidate, type AiManualInput, type AiScanDiagnostic, type AiVerificationRecord } from "../../shared/ai-adaptation";

const field = "w-full rounded-lg border border-ink/20 bg-panel p-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent";
const button = "rounded-full bg-accent/10 px-4 py-2 text-sm text-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent";
export function adaptationLoginKey(row:AiCandidate){
  if(row.authenticated===true)return "adapt.signedIn";
  if(row.authenticated===false)return "adapt.needsSignIn";
  // History is displayed separately: the user may have signed in outside this app.
  return "adapt.loginUnknown";
}
export function adaptationFailureKey(error: unknown) {
  const phase = (error as { body?: { phase?: string } } | null)?.body?.phase;
  if (phase === "create") return "adapt.creationFailed";
  if (phase === "save") return "adapt.saveFailed";
  if (phase === "reverify") return "adapt.checkRequired";
  const reason=(error as {body?:{check?:{reason?:string}}}|null)?.body?.check?.reason;
  if(reason==="signed_out")return "adapt.failureAuth";
  if(reason==="credits")return "adapt.failureCredits";
  if(reason==="rate_limit")return "adapt.failureRate";
  if(reason==="timeout")return "adapt.failureTimeout";
  const message=error instanceof Error?error.message:String(error);
  if(/ENOENT|EACCES|EPERM|not found|does not exist/i.test(message))return "adapt.failurePath";
  if(/process exited|protocol|handshake|initialize|JSON-RPC/i.test(message))return "adapt.failureStartup";
  return "adapt.failed";
}
const VERDICT_KEYS = {
  verified: "adapt.verdict.verified",
  stale: "adapt.verdict.stale",
  failed: "adapt.verdict.failed",
  "failed-auth": "adapt.verdict.failedAuth",
  unverified: "adapt.verdict.unverified",
} as const;
export function AiAdaptation({ onConfigure, onBrowse }: { onBrowse?: () => void; onConfigure?: (instanceId: string) => void }) {
  const { refreshInstances, dispatch } = useStoreActions();
  const [rows, setRows] = useState<AiCandidate[] | null>(null);
  const [diagnostics, setDiagnostics] = useState<AiScanDiagnostic[]>([]);
  const [scannedFolder, setScannedFolder] = useState("");
  const [query, setQuery] = useState("");
  const [desktopSetup, setDesktopSetup] = useState<string | null>(null);
  const [drivers, setDrivers] = useState<{ id: string; name: string }[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [names, setNames] = useState<Record<string, string>>({});
  const [models, setModels] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, string>>({});
  const [retryIds, setRetryIds] = useState<Set<string>>(new Set());
  // Keep only opaque submission IDs. A normal second verification always gets a new ID.
  const submissions = useRef(new Map<string, string>());
  const resetRetry = (id: string) => {
    submissions.current.delete(id);
    setRetryIds(old => { if (!old.has(id)) return old; const next = new Set(old); next.delete(id); return next; });
    setResults(old => ({ ...old, [id]: "" }));
    setVerified(old => { const next = new Set(old); next.delete(id); return next; });
  };
  const [checkingId, setCheckingId] = useState<string | null>(null);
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
  const scan = async (chooseFolder = false, source?: "local-tools" | "local-api") => {
    if (controller.current) return;
    setBusy(true); setError("");
    const stop = new AbortController(); controller.current = stop;
    try {
      const folder = chooseFolder ? await window.ogb?.pickFolder?.() : source === "local-tools" ? scannedFolder : undefined;
      if (chooseFolder && !folder) return;
      const params = new URLSearchParams();
      if (folder) params.set("folder", folder);
      if (source) params.set("source", source);
      const data = await api<{ candidates: AiCandidate[]; drivers: typeof drivers; diagnostics?: AiScanDiagnostic[] }>("/api/ai-adaptation" + (params.size ? "?" + params.toString().replace(/\+/g, "%20") : ""), { signal: stop.signal, timeoutMs: 20000 });
      if(stop.signal.aborted)return;
      const keep = (value?: string) => Boolean(source && (source === "local-api" ? value !== "local-api" : value === "local-api"));
      setDiagnostics(old => [...old.filter(item => keep(item.source)), ...(data.diagnostics ?? [])]);
      if (source !== "local-api") setScannedFolder(folder || "");
      submissions.current.clear();
      setDesktopSetup(null); setQuery(""); setRows(old => [...(old ?? []).filter(row => keep(row.source) && !data.candidates.some(item => item.id === row.id)), ...data.candidates].sort((a, b) => Number(b.selectable) - Number(a.selectable))); setDrivers(data.drivers); setSelected(new Set()); setResults({}); setVerified(new Set()); setRetryIds(new Set());
    } catch (e) { if (!stop.signal.aborted) setError(String(e instanceof Error ? e.message : e)); }
    finally { setBusy(false); controller.current = null; }
  };
  const updateCheck = (id: string, latest?: AiVerificationRecord) => {
    if (id === "manual") return;
    setRows(old => old?.map(row => {
      if (row.id !== id) return row;
      // As in the server history, retain only the last attempt per model.
      const others = row.verification?.filter(check => check.model !== latest?.model) ?? [];
      return { ...row, verification: latest ? [latest, ...others].slice(0, 20) : [] };
    }) ?? null);
  };
  const run = async (items: Array<{ id: string; body: object }>) => {
    if (controller.current) return;
    setBusy(true); setError("");
    const stop = new AbortController(); controller.current = stop;
    try {
      for (const item of items) {
        if (stop.signal.aborted) break;
        const retryCreationOnly = retryIds.has(item.id);
        setCheckingId(item.id);
        setResults(old => ({ ...old, [item.id]: t(retryCreationOnly ? "adapt.creatingOnly" : "adapt.checking") }));
        setVerified(old => { const next = new Set(old); next.delete(item.id); return next; });
        try {
          const requestId = submissions.current.get(item.id) ?? randomUuid();
          submissions.current.set(item.id, requestId);
          const response = await api("/api/ai-adaptation", {
            method: "POST", body: JSON.stringify({ ...item.body, requestId, retryCreationOnly: retryCreationOnly || undefined }),
            signal: stop.signal, timeoutMs: 720000,
          });
          if (!response?.bot?.id) throw new TypeError(t("adapt.unconfirmed"));
          resetRetry(item.id);
          updateCheck(item.id, response.latestCheck);
          dispatch({ type: "botPatched", bot: response.bot });
          if (response.verified === true) setVerified(old => new Set([...old, item.id]));
          setResults(old => ({ ...old, [item.id]: t(response.existing ? "adapt.existing" : "adapt.created", { name: response.bot.name }) }));
          setSelected(old => { const next = new Set(old); next.delete(item.id); return next; });
          if (item.id === "manual") { setManual(old => ({ ...old, key: "" })); setEnvironment(""); }
        } catch (e) {
          const data = (e as { body?: { verified?: boolean; saved?: boolean; phase?: string; latestCheck?: AiVerificationRecord } } | null)?.body;
          // A transport error can follow a committed write. Reconcile the exact submission
          // before allowing another potentially billable model call.
          if (!data && (stop.signal.aborted || e instanceof TypeError || e instanceof DOMException)) {
            setRetryIds(old => new Set(old).add(item.id));
            setResults(old => ({ ...old, [item.id]: t(stop.signal.aborted ? "adapt.cancelled" : "adapt.unconfirmed") }));
            continue;
          }
          if (data?.phase === "create" && data.saved && data.verified) {
            setRetryIds(old => new Set(old).add(item.id));
            setVerified(old => new Set(old).add(item.id));
          } else if (data?.phase === "save" || data?.phase === "reverify") {
            resetRetry(item.id);
          } else if (!retryCreationOnly) {
            submissions.current.delete(item.id);
          }
          updateCheck(item.id, data?.latestCheck);
          setResults(old => ({ ...old, [item.id]: stop.signal.aborted ? t("adapt.cancelled") : `${t(adaptationFailureKey(e))} ${e instanceof Error ? e.message : String(e)}` }));
        }
      }
      void refreshInstances();
    } finally { setCheckingId(null); setBusy(false); controller.current = null; }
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
  const visibleRows = rows?.filter(row => `${row.name} ${row.location}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name));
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
    {diagnostics.length > 0 && <details className="mt-3 text-sm" data-scan-diagnostics><summary>{t("adapt.diagnostics")}</summary><p>{t("adapt.diagnosticHelp")}</p>{diagnostics.map((item,index)=><div key={index} className="mt-2"><p>{t(`adapt.scanSource.${item.source}`)} · {t(item.state === "ok" ? "adapt.scanChecked" : item.state === "unavailable" ? "adapt.serviceNotRunning" : "adapt.scanPartial")} · {item.elapsedMs} ms</p>{item.locations?.map(location=><p key={location} className="break-all text-xs">{location}</p>)}</div>)}</details>}
    {scannedFolder && <p className="mt-2 break-all text-xs text-ink-secondary">{t("adapt.folder")} · {scannedFolder}</p>}
    {rows && <div className="mt-2 flex gap-2"><button className={button} disabled={busy} onClick={() => void scan(false, "local-tools")}>{t("adapt.retryTools")}</button><button className={button} disabled={busy} onClick={() => void scan(false, "local-api")}>{t("adapt.retryServices")}</button></div>}
    {rows?.length === 0 && <p className="mt-3 text-sm">{t("adapt.empty")}</p>}
    {Boolean(rows?.length) && <input aria-label={t("adapt.searchProviders")} placeholder={t("adapt.searchProviders")} className={`${field} mt-3`} value={query} onChange={e => setQuery(e.target.value)} />}
    {visibleRows?.map((row,index) => {
      const latest = row.verification?.[0];
      const model = models[row.id]?.trim();
      const checking = checkingId === row.id;
      const verdict = checking || (model && model !== latest?.model) ? null : verificationVerdict(row.verification);
      const live = verified.has(row.id);
      return <div key={row.id} className="mt-3 min-w-0 border-t border-ink/10 pt-3">
      {(index===0 || visibleRows[index-1].name!==row.name) && <h3 data-installation-group className="mb-2 font-semibold">{row.name} · {t("adapt.installations",{count:visibleRows.filter(item=>item.name===row.name).length})}</h3>}
      <p className="text-xs text-ink-secondary">{row.source && t(`adapt.installSource.${row.source}`)}{row.setupInstanceId ? ` · ${t("adapt.configuredInstallation")}` : ""}</p>
      <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" disabled={busy || !row.selectable} checked={selected.has(row.id)} onChange={e => setSelected(old => { const next = new Set(old); if (e.target.checked) next.add(row.id); else next.delete(row.id); return next; })} />{row.experimentalAdapter === "zcode" && <img src={ZCODE_ICON.dataUrl} alt="" width={24} height={24} />}{row.name}</label>
      {row.location && <p className="mt-1 break-all text-xs text-ink-secondary">{row.location}</p>}
      {rows!.filter(item => item.name === row.name).length > 1 && <p className="text-xs text-ink-secondary">{t(row.setupInstanceId || row.source === "configured" ? "adapt.currentInstallation" : "adapt.otherInstallation")}</p>}
      <p className="mt-1 text-xs text-ink-secondary">{t(adaptationLoginKey(row))}</p>
      {row.installsRuntime && <p className="mt-1 text-xs text-ink-secondary">{t("adapt.installRuntime")}</p>}
      {row.experimentalAdapter === "zcode" && <p className="mt-1 text-xs text-ink-secondary">{t("adapt.zcodeExperimental")}</p>}
      {(!row.selectable || (!checking && !live && !verdict)) && <p className="mt-1 text-xs text-ink-secondary">{t(row.selectable ? (row.source === "provider" ? "adapt.configuredService" : "adapt.unverified") : row.reason === "path-missing" ? "adapt.pathMissing" : row.reason === "desktop-experimental" ? "adapt.unverified" : row.reason === "no-models" ? "adapt.noModels" : row.reason === "needs-sign-in" ? "adapt.needsSignIn" : row.reason === "needs-setup" ? "adapt.needsSetup" : row.reason === "managed-provider" ? "adapt.managed" : "adapt.missing")}</p>}
      {(live || verdict) && <p className="mt-1 break-words text-xs font-medium text-ink-secondary"
        data-verification-verdict={live ? "verified" : verdict?.status}>
        {latest?.model && <>{latest.model} · </>}
        {live ? t("adapt.verified") : verdict && t(VERDICT_KEYS[verdict.status])}
      </p>}
      {row.name === "Trae CLI" && <p className="mt-1 text-xs text-ink-secondary">{t("adapt.traeCli")}</p>}
      {row.desktopSetup && <div className="mt-2 text-sm">
        <p>{t(row.desktopSetup.id === "trae" ? "adapt.traeDesktopSetup" : "adapt.workbuddyComponentMissing")}</p>
        {row.desktopSetup.componentIssue && <p>{t(row.desktopSetup.componentIssue === "partial" ? "adapt.componentPartial" : row.desktopSetup.componentIssue === "ambiguous" ? "adapt.componentAmbiguous" : "adapt.componentPacked")}</p>}
        {row.desktopSetup.runtimePaths && <details><summary>{t("adapt.checkedComponents")}</summary>{row.desktopSetup.runtimePaths.map(path => <p className="break-all text-xs" key={path}>{path}</p>)}</details>}
        <button type="button" className={button} disabled={busy} onClick={() => setDesktopSetup(desktopSetup === row.id ? null : row.id)}>{t("adapt.desktopSetup")}</button>
        {desktopSetup === row.id && <LocalAiApps key={row.id + row.desktopSetup.executable} initialApp={{id:row.desktopSetup.id,name:row.name,executable:row.desktopSetup.executable,state:"component-missing",scanned:[row.desktopSetup.executable],runtimePaths:row.desktopSetup.runtimePaths}} />}
      </div>}
      {row.verification?.map(check=><p key={`${check.model}-${check.checkedAt}`} className="mt-1 text-xs text-ink-secondary" data-verification-record>{t("adapt.checkHistory",{at:new Date(check.checkedAt).toLocaleString(),model:check.model || t("adapt.defaultModel")})} · {t(check.state==="unverified"?"adapt.checkUnverified":check.state==="changed"?"adapt.checkChanged":check.state==="expired"?"adapt.checkExpired":check.ok?"adapt.checkPassed":"adapt.checkFailed")} {check.state==="historical" && check.reason && !(check === latest && verdict?.status === "failed-auth") && t(adaptationFailureKey({body:{check:{reason:check.reason}}}))}</p>)}
      {row.setupInstanceId && onConfigure && <button type="button" className="mt-2 text-sm text-accent underline" onClick={() => onConfigure(row.setupInstanceId!)}>{t("adapt.configureProvider")}</button>}
      {selected.has(row.id) && <div className="mt-2 grid gap-2 sm:grid-cols-2"><label className="text-sm">{t("adapt.botName")}<input className={field} disabled={busy} value={names[row.id] ?? row.name} onChange={e => setNames(v => ({ ...v, [row.id]: e.target.value }))} /></label><label className="text-sm">{t("adapt.model")}<input className={field} disabled={busy} value={models[row.id] ?? ""} placeholder={t("adapt.defaultModel")} onChange={e => { setModels(v => ({ ...v, [row.id]: e.target.value })); resetRetry(row.id); }} list={`models-${row.id}`} /><datalist id={`models-${row.id}`}>{row.models?.map(model => <option key={model} value={model} />)}</datalist></label></div>}
      {results[row.id] && (verdict?.status === "failed-auth"
        ? <details className="mt-2 break-words text-sm"><summary className="cursor-pointer">{t("engineSetup.details")}</summary>{results[row.id]}</details>
        : <p role="status" className="mt-2 break-words text-sm">{results[row.id]}</p>)}
    </div>;
    })}
    {Boolean(rows?.length) && <button className={`${button} mt-3`} disabled={busy || selected.size === 0 || [...selected].some(id => names[id] !== undefined && !names[id].trim())} onClick={() => void run(rows!.filter(row => selected.has(row.id)).map(row => ({ id: row.id, body: { candidateId: row.id, name: names[row.id] ?? row.name, model: models[row.id] || undefined } })))}>{selected.size > 0 && [...selected].every(id => retryIds.has(id)) ? t("adapt.retryCreation") : t("adapt.createSelected", { count: selected.size })}</button>}
    {manualOpen && <form onChangeCapture={event => {
      if (event.target.getAttribute("name") !== "assistantName") resetRetry("manual");
    }} className="mt-4 grid min-w-0 gap-3 border-t border-ink/10 pt-4" onSubmit={e => { e.preventDefault(); addManual(); }}>
      <label className="text-sm">{t("adapt.botName")}<input required maxLength={80} className={field} disabled={busy} name="assistantName" value={manual.name} onChange={e => setManual(v => ({ ...v, name: e.target.value }))} /></label>
      <label className="text-sm">{t("adapt.type")}<Select className="w-full" disabled={busy} value={manual.driver} onChange={e => { resetRetry("manual"); setManual(v => ({ ...v, driver: e.target.value })); }}><option value="customAcp">{t("adapt.acp")}</option><option value="openai-compat">{t("adapt.api")}</option>{drivers.filter(d => !["customAcp", "openai-compat"].includes(d.id)).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></label>
      {manual.driver === "openai-compat" ? <><label className="text-sm">{t("adapt.url")}<input required type="url" className={field} disabled={busy} value={manual.url} placeholder="http://127.0.0.1:1234/v1" onChange={e => setManual(v => ({ ...v, url: e.target.value }))} /></label><label className="text-sm">{t("adapt.key")}<input type="password" autoComplete="off" className={field} disabled={busy} value={manual.key} onChange={e => setManual(v => ({ ...v, key: e.target.value }))} /></label></> : <><label className="text-sm">{t("adapt.command")}<input required className={field} disabled={busy} value={manual.cli} placeholder={'"C:\\Tools\\agent.exe" --acp'} onChange={e => setManual(v => ({ ...v, cli: e.target.value }))} /></label><p className="text-xs text-ink-secondary">{t("adapt.cliHelp")}</p><details><summary className="cursor-pointer text-sm">{t("adapt.advanced")}</summary><label className="text-sm">{t("adapt.environment")}<textarea className={field} disabled={busy} value={environment} onChange={e => setEnvironment(e.target.value)} placeholder={'{"MY_AGENT_TOKEN":"…"}'} /></label></details></>}
      <label className="text-sm">{t("adapt.model")}<input required={manual.driver === "openai-compat"} className={field} disabled={busy} value={manual.model} placeholder={t("adapt.defaultModel")} onChange={e => setManual(v => ({ ...v, model: e.target.value }))} /></label>
      <button type="submit" className={button} disabled={busy}>{t(retryIds.has("manual") ? "adapt.retryCreation" : "adapt.createManual")}</button>
      {results.manual && <p role="status" className="break-words text-sm">{results.manual}</p>}
    </form>}
  </section>;
}
