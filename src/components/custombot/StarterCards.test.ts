// @vitest-environment happy-dom
import { createElement, act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { StarterCards } from "./StarterCards";
import { getDraft, setDraft } from "@/lib/drafts";
import type { Bot } from "@/state/store";
it("offers editable suggestions without sending or overwriting a draft", async () => {
 vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
 const host=document.createElement("div");document.body.append(host);const root=createRoot(host);
 const id="bot:starter-test:thread";setDraft(localStorage,id,"My existing draft");
 try {
  await act(async()=>root.render(createElement(StarterCards,{bot:{id:"starter-test",threadId:"thread"} as Bot})));
  const buttons=host.querySelectorAll<HTMLButtonElement>(".custombot-starters button");expect(buttons.length).toBe(4);
  const prompt=buttons[0].querySelector("[data-starter-prompt]")!.textContent;
  await act(async()=>buttons[0].click());
  expect(getDraft(localStorage,id)).toBe(`My existing draft\n\n${prompt}`);
  await act(async()=>host.querySelector<HTMLButtonElement>("[data-starter-heading] button")!.click());
  expect(host.querySelector("[data-starter-prompt]")).toBeNull();
  expect(host.querySelectorAll(".custombot-starters button")).toHaveLength(4);
  expect(getDraft(localStorage,id)).toBe(`My existing draft\n\n${prompt}`);
 } finally {await act(async()=>root.unmount());host.remove();setDraft(localStorage,id,"");vi.unstubAllGlobals();}
});
