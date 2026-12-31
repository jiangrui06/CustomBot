import { useState } from "react";
import { ArrowUpRight, FileText, Search, CalendarDays, Lightbulb, ListChecks, PenLine, RefreshCw, ChartColumn } from "lucide-react";
import { appendComposerDraft } from "@/lib/drafts";
import { t } from "@/lib/i18n";
import type { Bot } from "@/state/store";
import type { LocaleKey } from "@/locales";

const starters: { key: LocaleKey; icon: typeof Search; prompt?: LocaleKey }[] = [
  { key: "custombot.planTitle", icon: ListChecks, prompt: "custombot.planPrompt" },
  { key: "custombot.writeTitle", icon: PenLine, prompt: "custombot.writePrompt" },
  { key: "custombot.analyzeTitle", icon: ChartColumn, prompt: "custombot.analyzePrompt" },
  { key: "custombot.researchTitle", icon: Search, prompt: "custombot.researchPrompt" },
  { key: "chat.setupCard.research", icon: Search },
  { key: "chat.setupCard.data", icon: FileText },
  { key: "helperIntro.ask.overview", icon: CalendarDays },
  { key: "helperIntro.ask.howto", icon: Lightbulb },
];
/** Suggestions add an editable draft; they never send a message or replace existing input. */
export function StarterCards({ bot }: { bot: Bot }) {
  const [more, setMore] = useState(false);
  return <section data-draft-starters aria-label={t("helperIntro.asks")}>
    <div data-starter-heading>
      <span>{t("custombot.startHint")}</span>
      <button type="button" onClick={() => setMore(value => !value)}><RefreshCw size={14} />{t("custombot.moreIdeas")}</button>
    </div>
    <div className="custombot-starters" aria-live="polite">
      {starters.slice(more ? 4 : 0, more ? 8 : 4).map(({ key, icon: Icon, prompt }) =>
        <button key={key} type="button" onClick={() => {
          appendComposerDraft(`bot:${bot.id}:${bot.threadId}`, t(prompt ?? key));
          document.querySelector<HTMLTextAreaElement>('[data-look="composer"] textarea')?.focus();
        }}>
          <span className="custombot-starter-icon"><Icon size={20} /></span>
          <span><strong>{t(key)}</strong>{prompt && <span data-starter-prompt>{t(prompt)}</span>}</span>
          <ArrowUpRight size={16} aria-hidden="true" />
        </button>)}
    </div>
  </section>;
}
