import {loadLocale} from "@/lib/i18n";
// @vitest-environment happy-dom
import {act,createElement} from "react";
import {createRoot} from "react-dom/client";
import {expect,it,vi} from "vitest";
const dispatch=vi.hoisted(()=>vi.fn());
vi.mock("@/state/store",()=>({useStore:()=>({dispatch})}));
import {ChiefIntro} from "./ChiefIntro";
it("sends the selected request through the existing card flow and hides actions after a reply",async()=>{
  await loadLocale("zh");
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);const host=document.createElement("div");document.body.append(host);const root=createRoot(host);
  const props={botId:"chief",threadId:"thread",message:{id:"intro",at:1,role:"bot" as const,kind:"options" as const},answered:false};
  try{await act(async()=>root.render(createElement(ChiefIntro,props)));await act(async()=>host.querySelector('button')!.click());expect(dispatch).toHaveBeenCalledWith({type:"answerCard",botId:"chief",threadId:"thread",messageId:"intro",answer:"帮我创建一个聊天助手"});await act(async()=>root.render(createElement(ChiefIntro,{...props,answered:true})));expect(host.querySelectorAll('button')).toHaveLength(0);}finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();}
});
