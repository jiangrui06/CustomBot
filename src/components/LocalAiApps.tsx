import { LOCAL_AI_ICONS } from "../../shared/local-ai-icons";
import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { api } from "@/state/store";
import { useStoreActions } from "@/state/store-select";
import { t } from "@/lib/i18n";
import type { LocalAiApp } from "../../server/local-ai-apps";
import { TraeRecovery } from "./TraeRecovery";

export function LocalAiApps({ initialApp }: { initialApp?: LocalAiApp } = {}) {
  const { refreshInstances } = useStoreActions();
  const [apps, setApps] = useState<LocalAiApp[]>(initialApp ? [initialApp] : []);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Record<string, string>>({});
  const [verified, setVerified] = useState<Record<string, boolean>>({});
  const [manual, setManual] = useState<Record<string, string>>(initialApp?.executable ? { [initialApp.id]: initialApp.executable } : {});
  const scan = async () => {
    setBusy("scan"); setError("");
    try { setApps((await api("/api/instances/local-apps")).apps); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };
  useEffect(() => { if (!initialApp) void scan(); }, []);
  const connect = async (id: string, mode?: "desktop") => {
    const key = mode === "desktop" ? `${id}:desktop` : id;
    setBusy(key); setError(""); setVerified(old => ({ ...old, [key]: false })); setResult(old => ({ ...old, [key]: t("localAi.checking") }));
    try {
      const response = await api("/api/instances/local-apps", { method: "POST", body: JSON.stringify({ id, ...(mode ? { mode } : {}), ...(manual[id]?.trim() ? { path: manual[id].trim() } : {}) }) });
      setApps(response.apps);
      setVerified(old => ({ ...old, [key]: false }));
      if (mode === "desktop") {
        setResult(old => ({ ...old, [key]: t("traeRecovery.connected") }));
        await refreshInstances(); return;
      }
      const checked = await api(`/api/instances/${response.instanceId}/check`, { method: "POST", body: "{}" });
      setVerified(old => ({ ...old, [key]: checked.ok === true }));
      setResult(old => ({ ...old, [key]: checked.ok === true ? t("localAi.passed") : `${t("localAi.failed")} ${checked.error ?? ""}` }));
      await refreshInstances();
    } catch (e) { setResult(old => ({ ...old, [key]: "" })); setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };
  return <section className="mx-4 rounded-2xl border border-ink/10 bg-panel p-4" aria-label={t("localAi.title")}>
    <div className="flex items-center justify-between gap-3"><h2 className="font-semibold text-ink">{t("localAi.title")}</h2><button disabled={busy !== null} onClick={() => void scan()} className="flex items-center gap-1 text-sm disabled:opacity-50"><RefreshCw size={14} />{t("localAi.scan")}</button></div>
    <p className="mt-2 text-sm text-ink-secondary">{t("localAi.intro")}</p>
    {busy === "scan" && <p role="status" className="mt-3 text-sm">{t("localAi.scanning")}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
    {apps.map(app => <div key={app.id} className="mt-4 border-t border-ink/10 pt-4">
      <div className="flex items-center gap-3"><img src={LOCAL_AI_ICONS[app.id].dataUrl} alt="" className="size-7 shrink-0 rounded-md object-contain" /><div className="min-w-0 flex-1"><h3 className="font-medium">{app.name}</h3><p className="text-sm text-ink-secondary">{t(verified[app.id] ? "localAi.verified" : app.state === "ready" ? "localAi.detected" : app.state === "unsupported" ? "localAi.unsupported" : app.state === "component-missing" ? "localAi.componentMissing" : "localAi.notFound")}</p></div>
        {app.state !== "ready" && !manual[app.id]?.trim() ? <a className="rounded-full bg-ink/5 px-4 py-2 text-sm" href={app.id === "trae" ? "https://docs.trae.cn/cli_get-started-with-trae-cli-2" : "https://www.workbuddy.cn/"} target="_blank" rel="noreferrer">{t("localAi.guide")}</a> : <button className="rounded-full bg-ink/5 px-4 py-2 text-sm disabled:opacity-50" disabled={busy !== null || app.state === "unsupported" || (app.state !== "ready" && !manual[app.id]?.trim())} onClick={() => void connect(app.id)}>{busy === app.id ? t("localAi.checking") : verified[app.id] ? t("localAi.recheck") : t("localAi.connect")}</button>}</div>
      {app.executable && <p className="mt-2 break-all text-xs text-ink-tertiary">{app.executable}</p>}
      {app.id === "trae" && app.executable && app.state !== "unsupported" && <button disabled={busy !== null} onClick={() => void connect(app.id, "desktop")} className="mt-2 rounded-full bg-accent/10 px-4 py-2 text-sm disabled:opacity-50">{t("localAi.traePersonal")}{verified[`${app.id}:desktop`] ? " ✓" : ""}</button>}
      {app.id === "trae" && <p className="mt-2 text-sm text-ink-secondary">{t("localAi.traeHelp")} <a href="https://docs.trae.cn/cli_agent-client-protocol" target="_blank" rel="noreferrer" className="text-accent underline">{t("localAi.guide")}</a></p>}
      {result[`${app.id}:desktop`] && <p role="status" className="mt-2 text-sm">{t("localAi.traePersonal")}: {result[`${app.id}:desktop`]}</p>}
      {result[app.id] && <p role="status" className="mt-2 text-sm">{result[app.id]}</p>}
      {app.id === "trae" && <TraeRecovery />}
      <details className="mt-2 text-xs text-ink-secondary"><summary className="cursor-pointer">{t("localAi.details")}</summary><ul className="my-2 break-all">{app.scanned.map(path => <li key={path}>{path}</li>)}</ul><label>{t("localAi.manual")}<input value={manual[app.id] ?? ""} onChange={e => setManual(old => ({ ...old, [app.id]: e.target.value }))} className="mt-1 w-full rounded-lg border border-ink/15 bg-panel p-2" placeholder={app.id === "trae" ? "C:\\…\\traecli.exe" : "C:\\…\\WorkBuddy.exe"} /></label></details>
    </div>)}
  </section>;
}
