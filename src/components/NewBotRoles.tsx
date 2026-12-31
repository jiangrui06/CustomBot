import { Check } from "lucide-react";
import type { CSSProperties } from "react";
import { BOT_ROLES, roleProfilePatch, type BotRole } from "@/lib/bot-roles";
import { t } from "@/lib/i18n";
import { MAUS_COLORS } from "@/lib/mascot";
import { freeName } from "@/lib/new-bot";
import { readyBot, readyBotCopy } from "@/lib/ready-bots";
import type { BotCreationDraft } from "@/lib/bot-creation-draft";
import type { Bot } from "@/state/store";
import { MausAvatar } from "./Avatar";

function starter(role: BotRole) {
  const template = readyBot(role.id)!;
  const { title, description } = readyBotCopy(template);
  return { ...roleProfilePatch(role), title, description, color: template.look.color };
}

type Identity = Pick<Bot, "name" | "title" | "description" | "soul" | "color">;

// Keep the original values with the dialog while its sections mount and unmount.
// A role may fill suggested fields, never the model, tools, access or custom image.
export function newBotRoles(draft: BotCreationDraft, named: boolean) {
  const { name, title, description, soul, color } = draft.bot;
  const original: Identity = { name, title, description, soul, color };
  let last: Identity | undefined;
  return (role: BotRole | undefined, bots: readonly Pick<Bot, "name">[]) => {
    const current = draft.bot;
    const previous = last ?? original;
    const next = role ? starter(role) : original;
    const generated = role ? { ...next, name: freeName(next.title, bots) } : original;
    const replacesText = (["description", "soul"] as const).some(field =>
      current[field]?.trim() && current[field] !== last?.[field] && current[field] !== generated[field]);
    return {
      title: role ? next.title : t("newBot.customSettings"),
      replacesText,
      apply: () => {
        draft.patch({
          description: generated.description, soul: generated.soul,
          ...(!named && current.name === previous.name && { name: generated.name }),
          ...(current.title === previous.title && { title: generated.title }),
          ...(current.color === previous.color && { color: generated.color }),
        });
        draft.chooseRole(role?.id);
        last = role ? generated : undefined;
      },
    };
  };
}

export type ChooseStarter = (role: BotRole | undefined) => void;

export function NewBotRoles({ selected, choose }: { selected?: string; choose: ChooseStarter }) {
  return <div className="new-assistant-roles" role="group" aria-label={t("newBot.startingRole")}>
    <div className="flex items-center justify-between gap-2">
      <span className="text-sm font-medium text-ink">{t("newBot.startingRole")}</span>
      <button type="button" className="new-assistant-custom" aria-pressed={!selected} onClick={() => { if (selected) choose(undefined); }}>
        {!selected && <Check size={14} aria-hidden="true" />}{t("newBot.customSettings")}
      </button>
    </div>
    <div className="new-assistant-grid">
      {BOT_ROLES.map(role => {
        const { title, description, color } = starter(role);
        const active = selected === role.id;
        return <button key={role.id} type="button" data-assistant-role={role.id} aria-pressed={active}
          style={{ "--role-color": MAUS_COLORS[color] } as CSSProperties}
          onClick={() => { if (!active) choose(role); }}>
          <span className="new-assistant-role-heading">
            <span aria-hidden="true"><MausAvatar color={color} size={36} animated={false} trackPointer={false} /></span>
            <strong>{title}</strong>
            {active && <Check size={16} aria-hidden="true" />}
          </span>
          <span className="new-assistant-role-summary">{description}</span>
        </button>;
      })}
    </div>
  </div>;
}
