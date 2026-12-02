import { useState } from "react";
import { BookOpen, Bot, Crown, FolderOpen, Plus, Search, Settings, SlidersHorizontal, Cpu, X } from "lucide-react";
import { useActiveLocale } from "@/lib/use-active-locale";
import { t } from "@/lib/i18n";
import { useStore, openBot } from "@/state/store";
import { NewBotDialog } from "../NewBotDialog";
import { ProjectDialog } from "./ProjectDialog";

export function WorkspaceSidebar({ open, onClose, collapseToIcons = false }: { open: boolean; onClose: () => void; collapseToIcons?: boolean; besidePanel?: boolean }) {
  useActiveLocale();
  const { state, dispatch } = useStore();
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<"assistant" | "project" | "knowledge" | null>(null);
  const bots = state.bots.filter(bot => !bot.hidden);
  const chief = bots.find(bot => bot.chiefOfStaff) ?? bots.find(bot => bot.defaultBot);
  const matches = (name: string) => name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  const assistants = bots.filter(bot => bot.id !== chief?.id && matches(bot.name));
  const projects = state.groups.filter(group => !group.dm && matches(group.name));
  const compact = collapseToIcons;
  const row = "flex min-h-11 w-full min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-raised focus-visible:outline-2 focus-visible:outline-focus";
  const select = (id: string) => { dispatch({ type: "select", id }); onClose(); };
  const settings = (section: "app" | "ai") => dispatch({ type: "toggleAppSettings", open: true, section });
  const active = (id: string) => state.selectedId === id ? "border-accent/25 bg-accent/10" : "border-transparent";
  return <>
    <aside aria-label={t("custombot.workspace")} data-custombot-sidebar="" className={`${open ? "flex" : "hidden"} absolute inset-y-0 left-0 z-40 w-[272px] max-w-[85vw] shrink-0 flex-col border-r border-hairline bg-panel p-3 md:relative md:flex ${compact ? "md:w-[72px]" : "md:w-[272px]"}`}>
      <div className={`flex h-14 shrink-0 items-center gap-3 ${compact ? "justify-center" : "px-2"}`}>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-ink"><Bot size={21} /></span>
        {!compact && <div className="min-w-0 flex-1"><strong className="text-[17px] font-semibold tracking-tight">CustomBot</strong><p className="mt-0.5 text-[11px] text-ink-tertiary">{t("custombot.workspace")}</p></div>}
        {!compact && <button aria-label={t("custombot.close")} className="ui-icon-button md:hidden" onClick={onClose}><X size={17} /></button>}
      </div>
      {!compact && <>
        <label className="mb-3 mt-3 flex h-10 items-center gap-2 rounded-xl border border-hairline bg-inset/60 px-3 text-ink-secondary focus-within:border-focus focus-within:ring-1 focus-within:ring-focus">
          <Search size={15} className="shrink-0" /><input aria-label={t("custombot.search")} placeholder={t("custombot.search")} value={query} onChange={event => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none" />
          {query && <button type="button" aria-label={t("settings.search.clear")} onClick={() => setQuery("")} className="rounded p-1 hover:bg-raised"><X size={13} /></button>}
        </label>
        <div className="mb-4 grid grid-cols-2 gap-2">
          <button onClick={() => setDialog("assistant")} className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-accent px-2 text-[12px] font-medium text-accent-ink hover:opacity-90 focus-visible:outline-2 focus-visible:outline-focus"><Plus size={15} />{t("custombot.createAssistant")}</button>
          <button onClick={() => setDialog("project")} className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-hairline bg-app px-2 text-[12px] font-medium hover:bg-raised focus-visible:outline-2 focus-visible:outline-focus"><FolderOpen size={14} />{t("custombot.createProject")}</button>
        </div>
      </>}
      <button aria-current={chief?.id === state.selectedId ? "page" : undefined} aria-label={t("custombot.chief")} title={t("custombot.chief")} className={`${row} border ${chief ? active(chief.id) : "border-hairline"} ${compact ? "justify-center px-0" : ""}`} onClick={() => { if (chief) { openBot(dispatch, chief, false); onClose(); } else settings("ai"); }}>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent-text"><Crown size={17} /></span>
        {!compact && <div className="min-w-0"><div className="font-medium">{t("custombot.chief")}</div><div className="mt-0.5 text-[11px] text-ink-secondary">{t("custombot.chiefRole")}</div></div>}
      </button>
      <div className="mt-3 min-h-0 flex-1 space-y-5 overflow-y-auto pb-3">
        <section aria-label={t("custombot.assistants")}>
          <div className="mb-1 flex h-8 items-center justify-between px-3 text-[11px] font-medium text-ink-tertiary">{!compact && <span>{t("custombot.assistants")} <span className="ml-1 tabular-nums">{assistants.length}</span></span>}{compact && <button aria-label={t("custombot.createAssistant")} title={t("custombot.createAssistant")} onClick={() => setDialog("assistant")} className="ui-icon-button"><Plus size={16} /></button>}</div>
          <div className="space-y-1">{assistants.map(bot => <div key={bot.id} className={`group flex min-w-0 items-center rounded-xl border ${active(bot.id)}`}>
            <button aria-label={bot.name} aria-current={state.selectedId === bot.id ? "page" : undefined} title={bot.name} className={`${row} flex-1 ${compact ? "justify-center px-0" : ""}`} onClick={() => { openBot(dispatch, bot, false); onClose(); }}>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-app text-xs font-semibold text-ink-secondary">{Array.from(bot.name)[0] || <Bot size={16} />}</span>
              {!compact && <span className="min-w-0 truncate font-medium">{bot.name}</span>}
            </button>
            {!compact && <button title={t("custombot.editAssistant", { name: bot.name })} aria-label={t("custombot.editAssistant", { name: bot.name })} className="mr-1 rounded-lg p-2 text-ink-tertiary hover:bg-inset hover:text-ink focus-visible:outline-2 focus-visible:outline-focus" onClick={() => dispatch({ type: "toggleSettings", botId: bot.id, open: true })}><SlidersHorizontal size={14} /></button>}
          </div>)}</div>
          {!compact && assistants.length === 0 && <p className="px-3 py-2 text-xs leading-5 text-ink-tertiary">{t(query.trim() ? "custombot.noMatches" : "custombot.emptyAssistants")}</p>}
        </section>
        <section aria-label={t("custombot.projects")}>
          <div className="mb-1 flex h-8 items-center justify-between px-3 text-[11px] font-medium text-ink-tertiary">{!compact && <span>{t("custombot.projects")} <span className="ml-1 tabular-nums">{projects.length}</span></span>}{compact && <button aria-label={t("custombot.createProject")} title={t("custombot.createProject")} onClick={() => setDialog("project")} className="ui-icon-button"><Plus size={16} /></button>}</div>
          <div className="space-y-1">{projects.map(group => <button key={group.id} aria-current={state.selectedId === group.id ? "page" : undefined} className={`${row} border ${active(group.id)} ${compact ? "justify-center px-0" : ""}`} title={group.name} onClick={() => select(group.id)}><FolderOpen size={17} className="shrink-0 text-ink-secondary" />{!compact && <span className="min-w-0 flex-1 truncate font-medium">{group.name}</span>}{group.working && <span aria-label={t("custombot.working")} className="size-2 shrink-0 rounded-full bg-success" />}</button>)}</div>
          {!compact && projects.length === 0 && <p className="px-3 py-2 text-xs leading-5 text-ink-tertiary">{t(query.trim() ? "custombot.noMatches" : "custombot.emptyProjects")}</p>}
        </section>
      </div>
      <div className="shrink-0 border-t border-hairline pt-2">
        <button className={row} title={t("custombot.models")} aria-label={t("custombot.models")} onClick={() => settings("ai")}><Cpu size={17} className="shrink-0 text-ink-secondary" />{!compact && <span>{t("custombot.models")}</span>}</button>
        <button className={row} title={t("custombot.knowledge")} aria-label={t("custombot.knowledge")} onClick={() => { dispatch({ type: "showKnowledge" }); onClose(); }}><BookOpen size={17} className="shrink-0 text-ink-secondary" />{!compact && <span>{t("custombot.knowledge")}</span>}</button>
        <button className={row} title={t("custombot.settings")} aria-label={t("custombot.settings")} onClick={() => settings("app")}><Settings size={17} className="shrink-0 text-ink-secondary" />{!compact && <span>{t("custombot.settings")}</span>}</button>
      </div>
    </aside>
    {dialog === "assistant" && <NewBotDialog onClose={() => setDialog(null)} />}
    {dialog === "project" && <ProjectDialog onClose={() => setDialog(null)} />}
  </>;
}
