import { useState } from "react";
import { api } from "@/state/store";
import { t } from "@/lib/i18n";

type Inspection = { targetId?:string; targets?:Array<{targetId:string;task:{task:string;cwd?:string}|null;error?:string}>; task: { task: string; cwd?: string; updatedAt: string; phase: string; revision: string } | null; recoverable: boolean; reason: string; answer?: string };
export function TraeRecovery() {
  const [state, setState] = useState<Inspection>();
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false), [recovered, setRecovered] = useState(false);
  async function run(recover = false, targetId?:string) {
    setBusy(true); setError("");
    try {
      if (recover) {
        await api("/api/instances/trae-desktop/recovery", { method: "POST", body: JSON.stringify({ targetId:state?.targetId,revision: state?.task?.revision, confirmed }) });
        setRecovered(true); setState(old => old ? { ...old, recoverable: false } : old);
      } else { setState(await api<Inspection>("/api/instances/trae-desktop/recovery"+(targetId?"?targetId="+encodeURIComponent(targetId):""))); setConfirmed(false); setRecovered(false); }
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); setConfirmed(false); }
    finally { setBusy(false); }
  }
  return <section aria-label={t("traeRecovery.title")} className="mt-3 space-y-2 rounded-xl border border-ink/15 p-3 text-sm">
    <button disabled={busy} onClick={() => void run()} className="text-accent underline">{t("traeRecovery.title")}</button>
    <p>{t("traeRecovery.boundary")}</p>
    {error && <p role="alert">{error}</p>}
    {state?.targets&&state.targets.length>1&&<div><p>{t("traeRecovery.selectTask")}</p>{state.targets.map(row=><button key={row.targetId} disabled={busy} className="block text-accent underline" onClick={()=>void run(false,row.targetId)}>{row.task?.task??row.targetId} · {row.task?.cwd??row.error}</button>)}</div>}
    {state && <><p role="status">{t(recovered ? "traeRecovery.recovered" : state.reason==="select-task"?"traeRecovery.selectTask":!state.task ? "traeRecovery.idle" : state.reason === "matched-result" ? "traeRecovery.matched" : state.reason === "desktop-exited" ? "traeRecovery.exited" : "traeRecovery.wait")}</p>
      {state.task && <dl className="break-all"><dt>{state.task.task}</dt><dd>{state.task.cwd ?? t("traeRecovery.legacy")}</dd><dd>{state.task.phase} · {state.task.updatedAt}</dd></dl>}
      {state.answer && <pre className="max-h-64 overflow-auto whitespace-pre-wrap">{state.answer}</pre>}
      {state.recoverable && <><label className="flex gap-2"><input type="checkbox" disabled={busy} checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />{t("traeRecovery.confirm")}</label><button disabled={busy || !confirmed} onClick={() => void run(true)} className="rounded-full bg-accent/10 px-3 py-2 disabled:opacity-50">{t("traeRecovery.release")}</button></>}
    </>}
  </section>;
}
