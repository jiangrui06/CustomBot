import { useState } from "react";
import { Pencil, Plus, Search } from "lucide-react";
import { t } from "@/lib/i18n";
import { type Bot } from "@/state/store";
import { BotAvatar } from "../Avatar";
import { Dialog } from "./Dialog";

export function AssistantLibrary({ bots, onClose, onNew, onPick }: {
  bots: Bot[];
  onClose: () => void;
  onNew?: () => void;
  onPick: (id: string, edit: boolean) => void;
}) {
  const [search, setSearch] = useState("");
  const term = search.trim().toLocaleLowerCase();
  const results = bots.filter(bot => !bot.hidden && !bot.movedTo && (!term ||
    [bot.name, bot.title].some(value => value?.toLocaleLowerCase().includes(term))));
  return <Dialog title={t("custombot.crew")} onClose={onClose}>
    <div className="crew-search">
      <label>
        <Search size={16} />
        <input type="search" data-dialog-initial-focus="" placeholder={t("custombot.findAssistant")} aria-label={t("custombot.findAssistant")}
          value={search} onChange={event => setSearch(event.target.value)} />
      </label>
      {onNew && <button type="button" onClick={onNew}><Plus size={15} />{t("custombot.newAssistant")}</button>}
    </div>
    <div data-crew-grid="">
      {results.map(bot => <article key={bot.id}>
        <button type="button" aria-label={t("custombot.chatWith", { name: bot.name })} onClick={() => onPick(bot.id, false)}>
          <div data-crew-face={bot.color}><BotAvatar bot={bot} size={76} animated={false} /></div>
          <strong title={bot.name}>{bot.name}</strong>
          <small title={bot.title}>{bot.chiefOfStaff ? t("custombot.lead") : bot.title || t("custombot.assistant")}</small>
        </button>
        <button type="button" aria-label={t("custombot.editAssistant", { name: bot.name })} onClick={() => onPick(bot.id, true)}>
          <Pencil size={15} />
        </button>
      </article>)}
    </div>
    {!results.length && <p className="desk-empty" role="status">{t("custombot.emptyCrew")}</p>}
  </Dialog>;
}
