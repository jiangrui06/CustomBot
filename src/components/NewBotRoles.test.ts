import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BotCreationDraft, EMPTY_BOT_DEFAULTS } from "@/lib/bot-creation-draft";
import { BOT_ROLES, botRole } from "@/lib/bot-roles";
import { NewBotRoles, newBotRoles } from "./NewBotRoles";

describe("assistant starters", () => {
  it("offers all the editor's roles as buttons with readable descriptions and a visible selection", () => {
    const html = renderToStaticMarkup(createElement(NewBotRoles, { selected: "coder", choose: vi.fn() }));
    for (const role of BOT_ROLES) {
      expect(html).toContain(`data-assistant-role="${role.id}" aria-pressed="${role.id === "coder"}"`);
      expect(html).toContain(role.title);
    }
    expect(html).toContain("Works inside a project folder");
    expect(html.match(/data-companion-portrait=/g)).toHaveLength(BOT_ROLES.length);
  });

  it("gives a suggested name a unique localised replacement and can return to the starting draft", () => {
    const draft = new BotCreationDraft(EMPTY_BOT_DEFAULTS, vi.fn());
    draft.patch({ name: "Ada" });
    const plan = newBotRoles(draft, false);
    const coding = plan(botRole("coder"), [{ name: "Coding partner" }]);
    expect(coding.replacesText).toBe(false);
    expect(draft.role).toBeUndefined();
    coding.apply();
    expect(draft.bot).toMatchObject({ name: "Coding partner 2", color: "cyan", soul: botRole("coder")!.soul });
    const change = plan(botRole("research"), []);
    expect(change.replacesText).toBe(false);
    change.apply();
    expect(draft.bot.name).toBe("Researcher");
    plan(undefined, []).apply();
    expect(draft.role).toBeUndefined();
    expect(draft.bot).toMatchObject({ name: "Ada", color: "green", soul: "", description: "", title: "" });
  });

  it("protects custom instructions and preserves edits, chosen appearance, model and permissions", () => {
    const draft = new BotCreationDraft(EMPTY_BOT_DEFAULTS, vi.fn());
    draft.patch({ name: "My default", description: "Saved purpose" });
    const plan = newBotRoles(draft, true);
    const first = plan(botRole("research"), []);
    expect(first.replacesText).toBe(true);
    first.apply();
    expect(draft.bot.name).toBe("My default");
    const mine = {
      name: "小林", color: "coral", avatarUrl: "/api/attachments/photo.png", approvalMode: "full",
      modelSelection: { instanceId: "custom", model: "worker" },
    } as const;
    draft.patch({ ...mine, soul: "Keep my edits" });
    const switchRole = plan(botRole("coder"), []);
    expect(switchRole.replacesText).toBe(true);
    expect(draft.bot.soul).toBe("Keep my edits");
    expect(draft.role).toBe("research");
    switchRole.apply();
    expect(draft.bot).toMatchObject({ ...mine, soul: botRole("coder")!.soul });
  });
});
