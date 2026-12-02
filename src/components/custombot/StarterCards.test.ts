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
  const buttons=host.querySelectorAll("button");expect(buttons.length).toBe(4);
  await act(async()=>buttons[0].click());
  expect(getDraft(localStorage,id)).toBe(`My existing draft\n\n${buttons[0].textContent}`);
 } finally {await act(async()=>root.unmount());host.remove();setDraft(localStorage,id,"");vi.unstubAllGlobals();}
});
