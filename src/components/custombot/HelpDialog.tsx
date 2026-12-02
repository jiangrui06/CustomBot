import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import { useActiveLocale } from "@/lib/use-active-locale";
import { Dialog } from "./Dialog";
import { AboutDialog } from "../AboutDialog";

const sections = ["Assistants", "Models", "Projects", "Knowledge", "Settings", "Trouble"] as const;

export function HelpDialog({ onClose }: { onClose: () => void }) {
  useActiveLocale();
  return <Dialog title={t("custombot.helpTitle")} onClose={onClose}>
    <p className="mb-5 text-sm text-ink-secondary">{t("custombot.helpIntro")}</p>
    <div className="space-y-5">{sections.map(section => <section key={section}>
      <h3 className="text-sm font-semibold">{t(`custombot.help${section}Title`)}</h3>
      <p className="mt-1 text-sm leading-6 text-ink-secondary">{t(`custombot.help${section}`)}</p>
    </section>)}</div>
  </Dialog>;
}

export function CustomBotInformationHost() {
  const [page, setPage] = useState<"help" | "about" | null>(null);
  useEffect(() => {
    const open = (event: Event) => {
      const target = (event as CustomEvent).detail;
      if (target === "custombot:help") setPage("help");
      if (target === "custombot:about") setPage("about");
    };
    window.addEventListener("custombot:information", open);
    return () => window.removeEventListener("custombot:information", open);
  }, []);
  return <>{page === "help" && <HelpDialog onClose={() => setPage(null)} />}<AboutDialog open={page === "about"} onClose={() => setPage(null)} /></>;
}
