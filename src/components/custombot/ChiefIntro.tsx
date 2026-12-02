import { useActiveLocale } from "@/lib/use-active-locale";
import { t } from "@/lib/i18n";
import { useStore, type Message } from "@/state/store";
export function ChiefIntro({ botId, threadId, message, answered }: { botId: string; threadId: string; message: Message; answered: boolean; followup?: Message }) {
  useActiveLocale();
  const { dispatch } = useStore();
  return <section className="max-w-xl rounded-2xl border border-hairline bg-panel p-5"><h2 className="text-lg font-semibold">{t("custombot.welcome")}</h2><p className="mt-2 text-sm leading-6 text-ink-secondary">{t("custombot.welcomeHelp")}</p>{!answered && <div className="mt-4 flex flex-wrap gap-2">{[t("custombot.askAssistant"), t("custombot.askTeam")].map(text => <button key={text} className="rounded-xl border border-hairline px-3 py-2 text-sm hover:bg-raised" onClick={() => dispatch({ type: "answerCard", botId, threadId, messageId: message.id, answer: text })}>{text}</button>)}<button className="rounded-xl px-3 py-2 text-sm text-ink-secondary hover:bg-raised" onClick={() => dispatch({type:"toggleAppSettings",open:true,section:"ai"})}>{t("custombot.connect")}</button></div>}</section>;
}
