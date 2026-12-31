import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { ArrowRight, AtSign, Hash, MessagesSquare, Paperclip, UserRound, X } from "lucide-react";
import { t } from "@/lib/i18n";
import { useReactor } from "@/lib/cloud-guest";
import { otherSpeaker } from "@/lib/own-profile";
import { peerLine } from "@/lib/peer-message";
import { replyAuthor, replySnippet } from "@/lib/replies";
import { canQuoteRoomText, roomTopics, type RoomTopic } from "@/lib/room-topics";
import { SIDEBAR_AND_PANEL_FIT, useMediaQuery } from "@/lib/use-media-query";
import { formatTime, type Bot, type Group, type Message } from "@/state/store";
import { useStoreDispatch } from "@/state/store-select";
import { stripLeakedSystemHarnessMessages } from "../../shared/system-message-guard";
import { BotAvatar } from "./Avatar";
import { useCanReact } from "./Reactions";
import { RoomTextMessage } from "./RoomTextMessage";
import { Dialog } from "./custombot/Dialog";
import { useGroupDesk } from "./group-desk-context";
import "./room-topics.css";

export type OpenTopic = (messageId: string) => void;

export interface RoomTopicActions {
  topics?: ReadonlyMap<string, RoomTopic>;
  onOpenTopic?: OpenTopic;
}

export function RoomTopicRow({ topics, onOpenTopic, ...row }: RoomTopicActions &
  Omit<ComponentProps<typeof RoomTextMessage>, "onOpenTopic" | "linkedTopic">) {
  const topic = topics?.get(row.message.id);
  const summary = topic?.root === row.message && topic.replies.length > 0;
  return <>
    <RoomTextMessage {...row} onOpenTopic={topic && !summary ? onOpenTopic : undefined}
      linkedTopic={Boolean(topic && topic.root !== row.message)} />
    {summary && onOpenTopic && <RoomTopicSummary topic={topic} members={row.members} onOpen={onOpenTopic} />}
  </>;
}

export function RoomTopicSummary({ topic, members, onOpen }: {
  topic: RoomTopic; members: Bot[]; onOpen: OpenTopic;
}) {
  const speakers = new Map<string, NonNullable<Message["from"]>>();
  for (const reply of topic.replies) {
    if (reply.from) speakers.set(reply.from.botId, reply.from);
    if (speakers.size === 3) break;
  }
  return (
    <button type="button" data-topic-open={topic.root.id} data-topic-summary=""
      className={topic.root.role === "user" ? "self-end" : "self-start"}
      onClick={() => onOpen(topic.root.id)}>
      {speakers.size > 0 ? <span aria-hidden="true" className="flex -space-x-1.5">
        {Array.from(speakers.values(), speaker =>
          <BotAvatar key={speaker.botId} bot={members.find(m => m.id === speaker.botId) ?? speaker}
            state="happy" size={20} animated={false} />)}
      </span> : <MessagesSquare size={14} aria-hidden="true" />}
      {t("room.topic.count", { count: topic.replies.length })}
      <ArrowRight size={14} aria-hidden="true" className="rtl:-scale-x-100" />
    </button>
  );
}

function topicText(message: Message) {
  const text = message.role === "user" ? peerLine(message)?.body ?? message.text
    : stripLeakedSystemHarnessMessages(message.text ?? "");
  return replySnippet(text ?? "", 440);
}

function RoomTopicPanel({ topic, selected, members, onClose, onJump, onReply }: {
  topic: RoomTopic; selected: Message; members: Bot[]; onClose: () => void;
  onJump: (id: string) => void; onReply?: () => void;
}) {
  const wide = useMediaQuery(SIDEBAR_AND_PANEL_FIT);
  const reactor = useReactor();
  const close = useRef<HTMLButtonElement>(null);
  const target = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus({ preventScroll: true });
    target.current?.scrollIntoView?.({ block: "nearest" });
  }, [selected.id, wide]);
  const title = t("room.topic.heading");
  const panel = (
    <aside data-topic-panel="" aria-label={title} onKeyDown={event => {
      if (event.key === "Escape" && !event.nativeEvent.isComposing) {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    }}>
      {wide && <header>
        <MessagesSquare size={16} className="text-accent" aria-hidden="true" />
        <strong>{title}</strong>
        <button type="button" data-topic-close="" ref={close} onClick={onClose} aria-label={t("common.close")}>
          <X size={17} aria-hidden="true" />
        </button>
      </header>}
      <div className="topic-scroll">
        {[topic.root, ...topic.replies].map(message => {
          const root = message === topic.root;
          const sender = message.from;
          const name = otherSpeaker(message, reactor === "user" ? null : reactor) ?? replyAuthor(message);
          return <button type="button" data-topic-message={message.id} key={message.id}
            aria-current={selected === message || undefined} ref={selected === message ? target : undefined}
            title={t("room.topic.locate")} onClick={() => onJump(message.id)}>
            {root ? <Hash size={20} className="text-accent" aria-hidden="true" />
              : sender ? <BotAvatar bot={members.find(m => m.id === sender.botId) ?? sender}
                size={30} state="happy" animated={false} />
                : <UserRound size={20} aria-hidden="true" />}
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2"><strong dir="auto">{name}</strong><small>{formatTime(message.at)}</small></span>
              <span dir="auto" className="topic-text">{topicText(message)}</span>
              {message.attachments?.map((file, i) => <span className="topic-file" key={i}>
                <Paperclip size={13} aria-hidden="true" />
                {file.kind === "file" ? file.name : t(file.kind === "image" ? "chat.reply.image" : "chat.reply.file")}
              </span>)}
            </span>
          </button>;
        })}
        {!topic.replies.length && <p className="py-6 text-center text-sm text-ink-secondary">{t("room.topic.empty")}</p>}
      </div>
      {onReply && <button type="button" data-topic-reply="" onClick={onReply}>
        <AtSign size={15} aria-hidden="true" />{t("room.topic.reply")}
      </button>}
    </aside>
  );
  return wide ? panel : <Dialog title={title} onClose={onClose}>{panel}</Dialog>;
}

export function useRoomTopics(group: Group, members: Bot[], disabled: boolean, selectReply: (message: Message) => void) {
  const { available, tab, setTab } = useGroupDesk();
  const dispatch = useStoreDispatch();
  const canReply = useCanReact(group.threadId) && !members.some(bot => bot.yourAccess === "view");
  const enabled = available && !group.dm && !disabled;
  const topics = useMemo(() => enabled ? roomTopics(group.messages) : undefined, [enabled, group.messages]);
  const [opened, setOpened] = useState<{ group: string; thread: string; id: string }>();
  const onOpenTopic = useCallback((id: string) => {
    setOpened({ group: group.id, thread: group.threadId, id });
    setTab("topic");
  }, [group.id, group.threadId, setTab]);
  const topic = tab === "topic" && opened?.group === group.id && opened.thread === group.threadId
    ? topics?.get(opened.id) : undefined;
  useEffect(() => {
    if (tab === "topic" && !topic) setTab(null);
    if (tab !== "topic" && opened) setOpened(undefined);
  }, [tab, opened, topic, setTab]);
  const selected = topic?.replies.find(reply => reply.id === opened?.id) ?? topic?.root;
  const panel = topic && selected && <RoomTopicPanel
    topic={topic} selected={selected} members={members} onClose={() => setTab(null)}
    onJump={messageId => {
      setTab(null);
      dispatch({ type: "focusMessage", threadId: group.threadId, messageId });
    }}
    onReply={canReply && canQuoteRoomText(selected) ? () => { setTab(null); selectReply(selected); } : undefined}
  />;
  return { topics, onOpenTopic: enabled ? onOpenTopic : undefined, panel };
}
