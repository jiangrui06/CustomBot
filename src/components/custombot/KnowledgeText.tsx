import { useLayoutEffect, useRef } from "react";
import type { KnowledgeSource } from "../../../shared/knowledge-citation";

/** Shared plain-text view. Only scroll the reader, never the chat behind it. */
export function KnowledgeText({ text, passage }: { text: string; passage?: KnowledgeSource["passage"] }) {
  const mark = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const node = mark.current, pane = node?.parentElement?.parentElement;
    if (!pane || !node) return;
    const bounds = node.getBoundingClientRect();
    pane.scrollTop += bounds.top - pane.getBoundingClientRect().top - Math.max(16, (pane.clientHeight - bounds.height) / 2);
  }, [passage]);
  if (passage === undefined) return <pre>{text}</pre>;
  return <pre dir="auto" className="whitespace-pre-wrap font-sans [overflow-wrap:anywhere]">
    {passage ? <>{text.slice(0, passage.start)}<mark ref={mark} className="rounded-sm bg-accent/25 text-ink">
      {text.slice(passage.start, passage.end)}</mark>{text.slice(passage.end)}</> : text}
  </pre>;
}
