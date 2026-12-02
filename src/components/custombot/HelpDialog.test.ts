// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadLocale } from "@/lib/i18n";
import { openExternalLink, HELP_CENTER_URL, RELEASES_URL, FEEDBACK_URL } from "@/lib/app-links";
vi.mock("./Dialog", () => ({ Dialog: ({title, children}: {title:string;children:import("react").ReactNode}) => createElement("section", {role:"dialog"}, title, children) }));
import { CustomBotInformationHost } from "./HelpDialog";
let root: Root, host: HTMLDivElement;
beforeEach(async () => { await loadLocale("zh"); vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true); host=document.createElement("div");document.body.append(host);root=createRoot(host); });
afterEach(async () => {await act(async()=>root.unmount());host.remove();vi.restoreAllMocks();vi.unstubAllGlobals();});
it.each([HELP_CENTER_URL,FEEDBACK_URL])("opens local product help without navigating: %s",async url=>{
 const external=vi.spyOn(window,"open");await act(async()=>root.render(createElement(CustomBotInformationHost)));
 await act(async()=>openExternalLink(url));expect(host.textContent).toContain("CustomBot 帮助中心");expect(host.textContent).toContain("项目群聊");expect(host.textContent).toContain("知识与记忆");expect(external).not.toHaveBeenCalled();
 await act(async()=>loadLocale("en"));expect(host.textContent).toContain("CustomBot Help");
 await act(async()=>loadLocale("zh-tw"));expect(host.textContent).toContain("CustomBot 說明中心");
});
it("shows this product's about information with no upstream release links",async()=>{
 const external=vi.spyOn(window,"open");await act(async()=>root.render(createElement(CustomBotInformationHost)));
 await act(async()=>openExternalLink(RELEASES_URL));expect(host.textContent).toContain("CustomBot");expect(host.textContent).toContain("Windows 桌面预览版");expect(host.textContent).not.toContain("MausBot");expect(host.querySelectorAll("a")).toHaveLength(0);expect(external).not.toHaveBeenCalled();
});
