import { useState } from "react";
import { api, type Message } from "@/state/store";
import { t } from "@/lib/i18n";
import { redactSecretsInText } from "../../shared/redact";
import { MessageAttachmentGallery } from "./AttachmentGallery";

/** Read a single, authorized source row, including the full output if the transcript clipped it. */
export async function readGoalSource(threadId: string, messageId: string): Promise<Message> {
  const path = `/api/threads/${encodeURIComponent(threadId)}/messages`;
  const id = encodeURIComponent(messageId);
  const page = await api<{ messages: Message[] }>(`${path}?around=${id}&limit=1`);
  const row = page.messages.find(item => item.id === messageId && item.role === "bot");
  if (!row || (!row.tool && !row.attachments?.length)) throw new Error("Missing goal evidence");
  if (!row.tool?.clipped) return row;
  const { output } = await api<{ output: string }>(`${path}/${id}/tool`);
  return { ...row, tool: { ...row.tool, output, clipped: false } };
}

export function GoalSource({ threadId, messageId, jump }: {
  threadId: string; messageId: string; jump: (id: string) => void;
}) {
  const [state, setState] = useState<Message | "loading" | "error" | null>(null);
  async function open() {
    if (state && typeof state !== "string") { setState(null); return; }
    // A collapsed tool run, hidden activity or paged-out message has no visible scroll target.
    const row = document.querySelector(`[data-mid="${CSS.escape(messageId)}"]`)?.lastElementChild;
    if (row?.getClientRects().length) { jump(messageId); return; }
    setState("loading");
    try { setState(await readGoalSource(threadId, messageId)); }
    catch { setState("error"); }
  }
  const source = typeof state === "object" ? state : null;
  return <>
    <button type="button" className="text-accent underline" disabled={state === "loading"} aria-expanded={Boolean(source)} onClick={open}>
      {t(source ? "custombot.goalHideSource" : state === "loading" ? "custombot.goalLoadingSource" : "custombot.goalSource")}
    </button>
    {state === "error" && <p role="alert">{t("custombot.goalSourceMissing")}</p>}
    {source && <div className="my-2 max-h-64 overflow-auto rounded-md bg-inset p-2" data-goal-source={source.id}>
      <time>{new Date(source.at).toLocaleString()}</time>
      {source.tool && <pre className="whitespace-pre-wrap break-words">{redactSecretsInText(
        [source.tool.name, source.tool.input, source.tool.output].filter(Boolean).join("\n"),
      )}</pre>}
      {source.text && <p className="whitespace-pre-wrap break-words">{redactSecretsInText(source.text)}</p>}
      {source.attachments?.length ? <MessageAttachmentGallery text="" attachments={source.attachments} message={{ threadId, messageId }} /> : null}
    </div>}
  </>;
}
