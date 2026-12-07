import { useState, type ReactNode } from "react";
import { t } from "@/lib/i18n";
import { AiAdaptation } from "./AiAdaptation";
import { LocalAiApps } from "./LocalAiApps";
import { ProjectLeaseRecovery } from "./ProjectLeaseRecovery";

/** Keep visited forms mounted: switching views must not abandon a running verification or draft. */
export function AiConnectionHub({ children, readOnly = false, onConfigure }: { children: ReactNode; readOnly?: boolean; onConfigure?: (instanceId: string) => void }) {
  const [view, setView] = useState("connections");
  const [visited, setVisited] = useState<string[]>([]);
  const active = readOnly ? "connections" : view;
  const choices = ["connections", ...readOnly ? [] : ["add", "desktop"]] as const;
  return <div className="min-w-0 space-y-5" data-ai-connection-hub="">
    <div className="space-y-3 px-4">
      <h1 className="text-[22px] font-semibold text-ink">{t("aiHub.title")}</h1>
      <p className="text-sm text-ink-secondary">{t("aiHub.intro")}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("aiHub.title")}>
        {choices.map(choice => <button key={choice} type="button" aria-pressed={active === choice}
          aria-controls={`ai-hub-${choice}`} className={`rounded-full px-4 py-2 text-sm focus-visible:outline-2 focus-visible:outline-accent ${active === choice ? "bg-accent/10 text-accent" : "bg-ink/5 text-ink-secondary"}`}
          onClick={() => { setView(choice); setVisited(old => old.includes(choice) ? old : [...old, choice]); }}>
          {t(choice === "connections" ? "aiHub.connections" : choice === "add" ? "aiHub.add" : "aiHub.desktop")}
        </button>)}
      </div>
    </div>
    <div id="ai-hub-connections" hidden={active !== "connections"}>
      <p className="mb-4 px-4 text-xs text-ink-secondary">{t("aiHub.statusHint")}</p>
      {children}
    </div>
    {!readOnly && <div id="ai-hub-add" hidden={active !== "add"}>{visited.includes("add") && <AiAdaptation onBrowse={() => setView("connections")} onConfigure={id => { setView("connections"); onConfigure?.(id); }} />}</div>}
    {!readOnly && <div id="ai-hub-desktop" hidden={active !== "desktop"}>
      {visited.includes("desktop") && <><p className="mb-4 px-4 text-sm text-ink-secondary">{t("aiHub.desktopHint")}</p><LocalAiApps /><ProjectLeaseRecovery /></>}
    </div>}
  </div>;
}
