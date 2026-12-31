import { useRef } from "react";
import { Search, X } from "lucide-react";
import { t } from "@/lib/i18n";
import "../../workspace-dialogs.css";

/** Keep focus in the filter when clearing it, including inside a modal form. */
export function WorkspaceSearch({ label, value, onChange, className }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  function clear() {
    onChange("");
    input.current?.focus();
  }
  return <div className={`workspace-filter ${className}`}>
    <Search size={15} aria-hidden="true" />
    <input ref={input} aria-label={label} placeholder={label} value={value}
      onChange={event => onChange(event.target.value)}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        // Enter in the member filter must never submit the outer project form.
        if (event.key === "Enter") event.preventDefault();
        if (event.key !== "Escape" || !value) return;
        event.preventDefault();
        event.stopPropagation();
        clear();
      }} />
    {value && <button type="button" onClick={clear} aria-label={t("model.simple.clearSearch")}
      title={t("model.simple.clearSearch")}><X size={14} aria-hidden="true" /></button>}
  </div>;
}
