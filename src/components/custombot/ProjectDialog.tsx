import { Select } from "@/components/Select";
import { useActiveLocale } from "@/lib/use-active-locale";
import { t } from "@/lib/i18n";
import { BotAvatar } from "../Avatar";
import { useState } from "react";
import { api, useStore, type Group } from "@/state/store";
import { Dialog, field, primary } from "./Dialog";

export function ProjectDialog({ onClose }: { onClose: () => void }) {
  useActiveLocale();
  const { state, dispatch } = useStore();
  const bots = state.bots.filter(bot => !bot.hidden);
  const chief = bots.find(bot => bot.chiefOfStaff) ?? bots[0];
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [cwd, setCwd] = useState("");
  const [lead, setLead] = useState(chief?.id ?? "");
  const [members, setMembers] = useState<string[]>(chief ? [chief.id] : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function create(start: boolean) {
    if (busy || !name.trim() || !lead || (start && !goal.trim())) return;
    setBusy(true); setError("");
    try {
      const { group } = await api<{ group: Group }>("/api/groups", { method: "POST", body: JSON.stringify({ name: name.trim(), memberIds: [...new Set([...members, lead])], setup: { bulletin: goal.trim(), cwd: cwd.trim() || null, defaultResponder: { kind: "member", botId: lead } } }) });
      dispatch({ type: "groupPatched", group }); dispatch({ type: "select", id: group.id });
      if (start) dispatch({ type: "sendGroup", groupId: group.id, text: goal.trim(), mode: "goal" });
      onClose();
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  }
  return <Dialog busy={busy} title={t("custombot.createProject")} onClose={() => { if (!busy) onClose(); }}><form aria-busy={busy} data-custombot-project className="space-y-4" onSubmit={event => { event.preventDefault(); void create(false); }}>
    <fieldset disabled={busy} className="min-w-0 space-y-4"><div className="custombot-form-section"><label className="block text-sm">{t("custombot.projectName")}<input required maxLength={100} className={field} value={name} onChange={event => setName(event.target.value)} placeholder={t("custombot.projectExample")} /></label>
    <label className="block text-sm">{t("custombot.goal")}<textarea maxLength={12000} className={field} rows={3} value={goal} onChange={event => setGoal(event.target.value)} placeholder={t("custombot.goalHint")} /></label>
    <label className="block text-sm">{t("custombot.folder")}<input className={field} value={cwd} onChange={event => setCwd(event.target.value)} placeholder={t("custombot.folderHint")} /><span className="text-xs text-ink-secondary">{t("custombot.folderHelp")}</span></label>
    </div><div className="custombot-form-section"><label className="block text-sm">{t("custombot.lead")}<Select className="w-full" value={lead} onChange={event => setLead(event.target.value)}>{bots.map(bot => <option key={bot.id} value={bot.id}>{bot.name}</option>)}</Select></label>
    <fieldset><legend className="mb-2 text-sm">{t("custombot.members")}</legend><div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{bots.map(bot => <label key={bot.id} data-member-selected={members.includes(bot.id) || lead === bot.id} className="flex items-center gap-2 rounded-xl border border-hairline p-3 text-sm"><input type="checkbox" checked={members.includes(bot.id) || lead === bot.id} disabled={lead === bot.id || busy} onChange={event => setMembers(current => event.target.checked ? [...current, bot.id] : current.filter(id => id !== bot.id))} /><BotAvatar bot={bot} size={28} motion="none" /><span className="min-w-0 truncate">{bot.name}</span></label>)}</div>{!bots.length && <p className="text-sm text-ink-secondary">{t("custombot.noBots")}</p>}</fieldset></div></fieldset>
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    <footer className="flex justify-end gap-3"><button disabled={busy || !name.trim() || !lead} className="rounded-xl border border-hairline px-4 py-2 text-sm" type="submit">{busy ? t("custombot.creating") : t("custombot.createProject")}</button><button disabled={busy || !name.trim() || !goal.trim() || !lead} type="button" className={primary} onClick={() => void create(true)}>{t("custombot.start")}</button></footer>
  </form></Dialog>;
}
