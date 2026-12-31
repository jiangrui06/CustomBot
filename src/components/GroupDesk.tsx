import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, FileCode2, FileText, Maximize2, MessageCircle, Minimize2, X } from "lucide-react";
import { t } from "@/lib/i18n";
import { handoffResult } from "@/lib/handoff-result";
import { attachmentBasename, splitTranscriptAttachments } from "@/lib/composer-attachments";
import { splitTranscriptCitations } from "@/lib/citations";
import { SIDEBAR_AND_PANEL_FIT, useMediaQuery } from "@/lib/use-media-query";
import { useShowThreads } from "@/lib/thread-preferences";
import { useFilePreview } from "@/lib/file-preview";
import { useAppPreview } from "@/lib/app-preview";
import { formatTime, openBot, useStore, type Bot, type Group, type Message } from "@/state/store";
import { BotAvatar } from "./Avatar";
import { AttachmentGallery, collectMessageFiles, fileIdentity, splitMessageAttachments, type GalleryFile } from "./AttachmentGallery";
import { requestMessageFile } from "./AttachmentPreview";
import { GroupDeskContext, type GroupDeskTab } from "./group-desk-context";
import { Dialog } from "./custombot/Dialog";

interface SharedFile { file: GalleryFile; messageId: string; at: number; image: boolean }
const TEXT_FILE = /\.(?:txt|md|mdx|json|ts|tsx|mjs|js|jsx|csv|py|go|rs|css|html|xml|yml|yaml|log|sql|java|c|cpp|cs|sh)$/i;
const LIMIT = 64 * 1024;

// Preserve message provenance. Only the existing message-file endpoint may resolve a path.
export function groupFiles(messages: readonly Message[]): SharedFile[] {
  const seen = new Set<string>();
  const rows: SharedFile[] = [];
  function add(m: Message, file: GalleryFile, image: boolean) {
    const key = file.private ? file.path : fileIdentity(file.path);
    if (seen.has(key)) return;
    seen.add(key);
    rows.push({ file, messageId: m.id, at: m.at, image });
  }
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role === "user") {
      // User uploads travel in the transcript, not the bot's attachment list.
      // Match RoomTextMessage and AttachedFileChip: never preview an arbitrary
      // user link, pasted example or non-private file as an uploaded document.
      if (m.kind !== "text" || !m.text?.includes("<attached-") || m.queued || m.id.startsWith("optimistic-")) continue;
      const { files, images } = splitTranscriptAttachments(splitTranscriptCitations(m.text).display);
      for (const file of files) if (file.private) add(m, file, false);
      for (const image of images) if (image.private) add(m, image, true);
      continue;
    }
    if (m.kind !== "text" && !m.roomRequest) continue;
    const { files, images } = splitMessageAttachments(m.attachments);
    const linked = m.kind === "text" && m.role === "bot" && m.text?.includes("[") ? collectMessageFiles(m.text, [...images, ...files.map(f => f.path)]) : [];
    for (const file of files) add(m, file, false);
    for (const path of images) add(m, { path, name: attachmentBasename(path), private: true }, true);
    for (const file of linked) add(m, file, false);
  }
  return rows;
}

export async function readTextPreview(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("No file body");
  const bytes = new Uint8Array(LIMIT);
  let size = 0;
  let clipped = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value.subarray(0, LIMIT - size);
      bytes.set(chunk, size);
      size += chunk.length;
      if (chunk.length < value.length) { clipped = true; break; }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size), { stream: clipped });
  if (text.includes("\0")) throw new Error("Binary data");
  return { text, clipped };
}

function TextPreview({ row, threadId }: { row: SharedFile; threadId: string }) {
  const [preview, setPreview] = useState<{ text: string; clipped: boolean } | "unavailable">();
  useEffect(() => {
    const controller = new AbortController();
    requestMessageFile(row.file.path, { threadId, messageId: row.messageId }, controller.signal)
      .then(readTextPreview)
      .then(value => { if (!controller.signal.aborted) setPreview(value); })
      .catch(() => { if (!controller.signal.aborted) setPreview("unavailable"); });
    return () => controller.abort();
  }, [row.file.path, row.messageId, threadId]);
  if (!preview || preview === "unavailable") return <p role="status">{t(preview ? "room.desk.unavailable" : "room.desk.loading")}</p>;
  return <><pre>{preview.text || t("room.desk.empty")}</pre>{preview.clipped && <p>{t("room.desk.limit")}</p>}</>;
}

function GroupFiles({ group, jump }: { group: Group; jump: (id: string) => void }) {
  const files = useMemo(() => groupFiles(group.messages), [group.messages]);
  const [picked, setPicked] = useState<SharedFile>();
  const row = picked && files.find(f => f.messageId === picked.messageId && f.file.path === picked.file.path);
  if (!files.length) return <p className="desk-empty">{t("room.desk.noFiles")}</p>;
  return <>
    {files.map(item => {
      const { file, messageId, at } = item;
      const Mark = /\.(?:js|ts|mjs|py|json|html|css|tsx)$/i.test(file.name) ? FileCode2 : FileText;
      return <button type="button" key={messageId + file.path} className="desk-row" data-desk-file="" aria-pressed={item === row}
        onClick={() => setPicked(item === row ? undefined : item)}>
        <Mark size={19} /><span>{file.name}</span><small>{formatTime(at)}</small>
      </button>;
    })}
    {row && <div className="desk-preview">
      <button type="button" className="desk-row" title={t("room.topic.locate")} onClick={() => jump(row.messageId)}>
        <span>{row.file.name}</span><ArrowUpRight size={16} />
      </button>
      {!row.image && TEXT_FILE.test(row.file.name) && <TextPreview key={JSON.stringify([row.messageId, row.file.path])} threadId={group.threadId} row={row} />}
      <AttachmentGallery {...(row.image ? { images: [row.file] } : { files: [row.file] })} message={{ threadId: group.threadId, messageId: row.messageId }} />
    </div>}
  </>;
}

const tabs = ["files", "handoffs", "members"] as const;
const headings = { files: "room.desk.files", handoffs: "room.desk.handoffs", members: "room.desk.members" } as const;
type Tool = typeof tabs[number];

export function DeskMember({ bot, lead, onOpen }: { bot: Bot; lead: boolean; onOpen: () => void }) {
  const label = t("custombot.chatWith", { name: bot.name });
  const role = bot.title?.trim();
  return <button type="button" className="desk-member" data-desk-member={bot.id}
    title={label} aria-label={lead ? `${label} · ${t("custombot.lead")}` : label} onClick={onOpen}>
    <span className="desk-member-avatar"><BotAvatar bot={bot} animated={false} size={36} /></span>
    <span className="desk-member-identity">
      <strong>{bot.name}</strong>
      {role && role !== bot.name && <small title={role}>{role}</small>}
    </span>
    {lead && <small className="desk-lead">{t("custombot.lead")}</small>}
    <MessageCircle size={16} aria-hidden="true" />
  </button>;
}

function GroupDetails({ group, tab, setTab, overlay }: {
  group: Group; tab: Tool; setTab: (next: GroupDeskTab) => void; overlay: boolean;
}) {
  const { state, dispatch } = useStore();
  const showThreads = useShowThreads();
  const [wide, setWide] = useState(false);
  const events = tab === "handoffs" ? group.messages.filter(m => m.roomRequest || m.comm || m.handoff).reverse() : [];
  function jump(messageId: string) {
    if (overlay) setTab(null);
    dispatch({ type: "focusMessage", threadId: group.threadId, messageId });
  }
  return <aside data-group-desk={tab} data-wide={wide && tab === "files"} aria-label={t("room.desk.open")}>
    <div className="desk-tabs">
      {tabs.map(id => <button type="button" key={id} data-desk-tab={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{t(headings[id])}</button>)}
      {!overlay && tab === "files" && <button type="button" onClick={() => setWide(v => !v)} aria-label={t(wide ? "room.desk.shrink" : "room.desk.expand")}>{wide ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>}
      {!overlay && <button type="button" onClick={() => setTab(null)} aria-label={t("custombot.close")}><X size={17} /></button>}
    </div>
    <div className="desk-scroll" key={tab}>
      {tab === "files" && <GroupFiles group={group} jump={jump} />}
      {tab === "handoffs" && (!events.length ? <p className="desk-empty">{t("room.desk.noHandoffs")}</p> : events.map(m =>
        <button key={m.id} type="button" className="desk-event" onClick={() => jump(m.id)} title={t("room.topic.locate")}>
          <small>{m.from?.name || m.comm?.withName} · {t(m.roomRequest?.phase === "result" ? "room.desk.result" : "room.desk.request")} · {formatTime(m.at)}</small>
          <span>{handoffResult(m)?.preview || m.tool?.name || m.comm?.withName || t("room.topic.locate")}</span>
        </button>))}
      {tab === "members" && group.memberIds.map(id => {
        const bot = state.bots.find(b => b.id === id);
        if (!bot) return null;
        return <DeskMember key={id} bot={bot}
          lead={group.defaultResponder.kind === "member" && group.defaultResponder.botId === id}
          onOpen={() => openBot(dispatch, bot, showThreads)} />;
      })}
    </div>
  </aside>;
}

export function GroupDesk({ group, children, blocked }: { group: Group; children: ReactNode; blocked: boolean }) {
  const roomy = useMediaQuery(SIDEBAR_AND_PANEL_FIT);
  const [selected, setSelected] = useState<{ thread: string; tab: GroupDeskTab }>();
  const filePreview = useFilePreview();
  const appPreview = useAppPreview();
  const available = !blocked && !group.dm && !filePreview && !appPreview;
  const trigger = useRef<HTMLElement | null>(null);
  const tab = !available ? null : selected?.thread === group.threadId ? selected.tab : roomy ? "files" : null;
  const setTab = useCallback((next: GroupDeskTab) => {
    if (!tab && next && document.activeElement instanceof HTMLElement) trigger.current = document.activeElement;
    setSelected({ thread: group.threadId, tab: next });
    if (!next && trigger.current?.isConnected) trigger.current.focus();
  }, [group.threadId, tab]);
  const value = useMemo(() => ({ tab, setTab, available }), [tab, setTab, available]);
  const details = tab && tab !== "topic" && <GroupDetails key={group.threadId} group={group} tab={tab} setTab={setTab} overlay={!roomy} />;
  return <GroupDeskContext.Provider value={value}>
    {children}
    {details && (roomy ? details : <Dialog title={t("room.desk.open")} onClose={() => setTab(null)}>{details}</Dialog>)}
  </GroupDeskContext.Provider>;
}
