import { FileText, Search, CalendarDays, Lightbulb } from "lucide-react";
import { appendComposerDraft } from "@/lib/drafts";
import { t } from "@/lib/i18n";
import type { Bot } from "@/state/store";
import type { LocaleKey } from "@/locales";

const starters: { key: LocaleKey; icon: typeof Search }[] = [
  { key: "chat.setupCard.research", icon: Search },
  { key: "chat.setupCard.data", icon: FileText },
  { key: "helperIntro.ask.overview", icon: CalendarDays },
  { key: "helperIntro.ask.howto", icon: Lightbulb },
];
/** Suggestions add an editable draft; they never send a message or replace existing input. */
export function StarterCards({ bot }: { bot: Bot }) {
  return <div className="custombot-starters" role="group" aria-label={t("helperIntro.asks")}>
    {starters.map(({ key, icon: Icon }) => <button key={key} type="button" onClick={() => {
      appendComposerDraft(`bot:${bot.id}:${bot.threadId}`, t(key));
      document.querySelector<HTMLTextAreaElement>('[data-look="composer"] textarea')?.focus();
    }}><span className="custombot-starter-icon"><Icon size={20} /></span><span>{t(key)}</span></button>)}
  </div>;
}
