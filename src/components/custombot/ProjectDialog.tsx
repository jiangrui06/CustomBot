import { Select } from "@/components/Select";
import { beginComposerDelivery, finishComposerDelivery, draftRevision, recoverFailedComposerSend, restoreComposerDraft } from "@/lib/drafts";
import { randomUuid } from "@/lib/random-uuid";
import { useActiveLocale } from "@/lib/use-active-locale";
import { t } from "@/lib/i18n";
import { BotAvatar } from "../Avatar";
import { useId, useState } from "react";
import { api, useStore, type Group } from "@/state/store";
import { Dialog, field, primary } from "./Dialog";
import { FolderOpen } from "lucide-react";
import { WorkspaceSearch } from "./WorkspaceSearch";

export function ProjectDialog({ onClose }: { onClose: () => void }) {
  useActiveLocale();
  const { state, dispatch } = useStore();
  const bots = state.bots.filter(bot => !bot.hidden);
  const chief = bots.find(bot => bot.chiefOfStaff) ?? bots[0];
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [bulletin, setBulletin] = useState("");
  const goalHelp = useId();
  const bulletinHelp = useId();
  const [cwd, setCwd] = useState("");
  const [lead, setLead] = useState(chief?.id ?? "");
  const [members, setMembers] = useState<string[]>(chief ? [chief.id] : []);
  const [search, setSearch] = useState("");
  const memberIds = new Set([...members, lead]);
  const query = search.trim().toLowerCase();
  const visible = bots.filter(bot => bot.name.toLowerCase().includes(query));
  const [picking, setPicking] = useState(false);
  const pickFolder = typeof window !== "undefined" && !window.ogb?.remoteClient?.active ? window.ogb?.pickFolder : undefined;
  const folderLabel = useId();
  const folderHint = useId();
  // A lost response leaves this dialog open. Only a new dialog starts a new project operation.
  const [creationKey] = useState(randomUuid);
  const [firstSendId] = useState(randomUuid);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = busy || picking;
  const canCreate = !locked && !!name.trim() && bots.some(bot => bot.id === lead);
  async function browse() {
    if (!pickFolder || locked) return;
    setPicking(true);
    try {
      const folder = await pickFolder(cwd.trim() || undefined);
      if (folder) setCwd(folder);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally { setPicking(false); }
  }
  async function create(start: boolean) {
    const text = goal.trim();
    if (!canCreate || (start && !text)) return;
    setBusy(true); setError("");
    try {
      const { group } = await api<{ group: Group }>("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": creationKey },
        body: JSON.stringify({
          name: name.trim(), memberIds: [...memberIds],
          setup: { bulletin, cwd: cwd.trim() || null, defaultResponder: { kind: "member", botId: lead } },
        }),
      });
      // The first task belongs to the new conversation, even when the user chooses to send it later.
      const draftId = `group:${group.id}:${group.threadId}`;
      if (text && !start) restoreComposerDraft(draftId, { text, attachments: [], channelMode: "goal" });
      dispatch({ type: "groupPatched", group });
      dispatch({ type: "select", id: group.id });
      if (start) {
        const sent = {
          draftId, revision: draftRevision(draftId), sendId: firstSendId, threadId: group.threadId,
          text, requestText: text, channelMode: "goal" as const, attachments: [],
        };
        beginComposerDelivery(draftId, { sendId: sent.sendId, threadId: sent.threadId, text, requestText: text, channelMode: "goal" });
        dispatch({
          type: "sendGroup", groupId: group.id, threadId: sent.threadId, sendId: sent.sendId,
          onAccepted: () => finishComposerDelivery(draftId, sent.sendId),
          text, mode: sent.channelMode, onError: () => recoverFailedComposerSend(sent),
        });
      }
      onClose();
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  }
  return <Dialog busy={locked} title={t("custombot.createProject")} onClose={() => { if (!locked) onClose(); }}><form aria-busy={locked} data-custombot-project className="space-y-4" onSubmit={event => { event.preventDefault(); void create(false); }}>
    <fieldset disabled={locked} className="project-fields min-w-0"><div className="custombot-form-section"><label className="block text-sm">{t("custombot.projectName")}<input data-dialog-initial-focus required maxLength={100} className={field} value={name} onChange={event => setName(event.target.value)} placeholder={t("custombot.projectExample")} /></label>
    <div>
      <label className="block text-sm">{t("custombot.goal")}
        <textarea name="goal" aria-describedby={goalHelp} maxLength={12000} className={field} rows={2}
          value={goal} onChange={event => setGoal(event.target.value)} placeholder={t("custombot.goalHint")} />
      </label>
      <p id={goalHelp} className="text-xs text-ink-secondary">{t("custombot.projectGoalHelp")}</p>
    </div>
    <div>
      <label className="block text-sm">{t("custombot.projectBulletin")}
        <textarea name="bulletin" aria-describedby={bulletinHelp} maxLength={12000} className={field} rows={2}
          value={bulletin} onChange={event => setBulletin(event.target.value)} />
      </label>
      <p id={bulletinHelp} className="text-xs text-ink-secondary">{t("custombot.projectBulletinHint")}</p>
    </div>
    <div>
      <label className="block text-sm" htmlFor={folderLabel}>{t("custombot.folder")}</label>
      <div className="flex items-center gap-2">
        <input id={folderLabel} aria-describedby={folderHint} className={`${field} min-w-0 flex-1`} value={cwd}
          onChange={event => setCwd(event.target.value)} placeholder={t("custombot.folderHint")} />
        {pickFolder && <button type="button" data-project-pick-folder onClick={() => void browse()}
          className="mt-1 flex shrink-0 items-center gap-1.5 rounded-xl border border-hairline bg-panel px-3 py-2 text-sm hover:bg-raised">
          <FolderOpen size={15} aria-hidden="true" />{t("room.folder.chooseShort")}
        </button>}
      </div>
      <p id={folderHint} className="mt-1 text-xs text-ink-secondary">{t("custombot.folderHelp")}</p>
    </div>
    </div>
    <div className="custombot-form-section">
      <label className="block text-sm">{t("custombot.lead")}
        <Select disabled={locked || !bots.length} className="w-full" value={lead} onChange={event => setLead(event.target.value)}>
          {!bots.some(bot => bot.id === lead) && <option value="" disabled>{t("custombot.lead")}</option>}
          {bots.map(bot => <option key={bot.id} value={bot.id}>{bot.name}</option>)}
        </Select>
      </label>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm">{t("custombot.members")}
          <span className="project-member-count" aria-live="polite">{bots.filter(bot => memberIds.has(bot.id)).length} / {bots.length}</span>
        </legend>
        {bots.length > 1 && <WorkspaceSearch className="project-member-filter" label={t("sidebar.search")} value={search} onChange={setSearch} />}
        <div className="project-members">
          {visible.map(bot => <label key={bot.id} data-member-selected={memberIds.has(bot.id)}>
            <input type="checkbox" checked={memberIds.has(bot.id)} disabled={lead === bot.id || locked}
              onChange={event => {
                const checked = event.target.checked;
                setMembers(current => checked ? [...current, bot.id] : current.filter(id => id !== bot.id));
              }} />
            <BotAvatar bot={bot} size={30} motion="none" />
            <span title={bot.name} className="min-w-0 truncate">{bot.name}</span>
            {lead === bot.id && <small>{t("custombot.lead")}</small>}
          </label>)}
        </div>
        {!visible.length && <p role="status" className="py-2 text-sm text-ink-secondary">{t(bots.length ? "custombot.noMatches" : "custombot.noBots")}</p>}
      </fieldset>
    </div></fieldset>
    <footer className="flex flex-wrap items-center justify-end gap-3">
      {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
      <button disabled={!canCreate} className={goal.trim() ? "rounded-xl border border-hairline px-4 py-2 text-sm" : primary} type="submit">{busy ? t("custombot.creating") : t("custombot.createProject")}</button>
      <button disabled={!canCreate || !goal.trim()} type="button" className={goal.trim() ? primary : "rounded-xl border border-hairline px-4 py-2 text-sm disabled:opacity-50"} onClick={() => void create(true)}>{t("custombot.start")}</button>
    </footer>
  </form></Dialog>;
}
