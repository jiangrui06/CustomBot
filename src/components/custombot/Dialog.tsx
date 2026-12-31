import { useActiveLocale } from "@/lib/use-active-locale";
import { t } from "@/lib/i18n";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { Layer } from "../Layer";

export const field = "mt-1 w-full rounded-xl border border-hairline bg-inset px-3 py-2 text-sm text-ink focus:outline-2 focus:outline-focus";
export const primary = "rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-ink disabled:opacity-40";

export function Dialog({ title, onClose, children, busy = false }: { title: string; onClose: () => void; children: ReactNode; busy?: boolean }) {
  useActiveLocale();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.showModal();
    // React's autoFocus runs while the native dialog is still hidden.
    ref.current?.querySelector<HTMLElement>("[data-dialog-initial-focus]")?.focus({ preventScroll: true });
    return () => { opener?.focus(); };
  }, []);
  return <Layer modal><dialog data-custombot-dialog ref={ref} aria-label={title} aria-busy={busy} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }} className="m-auto max-h-[85vh] w-[min(680px,92vw)] overflow-y-auto rounded-2xl border border-hairline bg-panel p-6 text-ink shadow-2xl backdrop:bg-black/50"><header className="mb-5 flex items-center justify-between"><h2 className="text-xl font-semibold">{title}</h2><button type="button" disabled={busy} aria-label={t("custombot.close")} onClick={onClose} className="rounded-lg p-2 hover:bg-raised"><X size={18} /></button></header>{children}</dialog></Layer>;
}
