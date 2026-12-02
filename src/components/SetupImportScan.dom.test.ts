// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SetupImportScan } from "./SetupImportScan";
import { AiAppsImport } from "./ImportSettings";
import type { SetupDetection, SetupFolder } from "../../shared/setup-import";
let container: HTMLDivElement, root: Root;
beforeEach(() => { vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); container = document.createElement("div"); document.body.append(container); root = createRoot(container); });
afterEach(async () => { await act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); delete window.ogb; });
const click = async (label: string) => { const button = [...container.querySelectorAll("button")].find(b => b.textContent === label); expect(button).toBeTruthy(); await act(() => button!.click()); };
const scan: SetupDetection = { skills: [{name:"pdf",source:"codex"}], tools: [], report: [
 {path:"C:/skills",source:"codex",kind:"directory",status:"scanned",resolvedPath:"E:/skills"},
 {path:"C:/skills/old",name:"old",source:"codex",kind:"skill",status:"imported"},
 {path:"C:/skills/bad",source:"codex",kind:"skill",status:"skipped",reason:"invalid"},
 {path:"C:/absent",source:"codex",kind:"directory",status:"skipped",reason:"missing"},
] };
it("shows resolved paths, imported entries and skip reasons; uses the native folder chooser and permits removing a selection", async () => {
 const change = vi.fn(); const refresh = vi.fn(); const pick = vi.fn().mockResolvedValue("E:/my-skills");
 window.ogb = {pickFolder:pick} as any;
 await act(() => root.render(createElement(SetupImportScan,{detection:scan,folders:[],busy:false,onFolders:change,onRefresh:refresh})));
 expect(container.textContent).toContain("E:/skills");
 await click("Already imported · 1"); expect(container.textContent).toContain("old");
 await click("Skipped · 2"); expect(container.textContent).toContain("Invalid format"); expect(container.textContent).toContain("C:/absent");
 await click("Add folder"); await click("Choose folder…");
 expect((container.querySelector("input") as HTMLInputElement).value).toBe("E:/my-skills");
 const buttons=[...container.querySelectorAll("button")].filter(b=>b.textContent==="Add folder");
 await act(()=>buttons.at(-1)!.click());
 expect(change).toHaveBeenCalledWith([{path:"E:/my-skills",source:"codex",kind:"skills"}]);
 const folders: SetupFolder[] = change.mock.calls[0]![0];
 await act(()=>root.render(createElement(SetupImportScan,{detection:scan,folders,busy:false,onFolders:change,onRefresh:refresh})));
 await click("Remove folder"); expect(change).toHaveBeenLastCalledWith([]);
 await click("Scan again"); expect(refresh).toHaveBeenCalledOnce();
});
it("rescans after import and keeps failures visible instead of claiming an empty result", async () => {
 const client={detect:vi.fn().mockResolvedValue(scan),apply:vi.fn().mockResolvedValue({skills:{added:["pdf"],present:[],skipped:[],filesLeftOut:0,review:[]}})};
 await act(async()=>root.render(createElement(AiAppsImport,{client,local:true})));
 await click("Bring them in"); expect(client.apply).toHaveBeenCalledWith({skills:true}); expect(client.detect).toHaveBeenCalledTimes(2);
 client.detect.mockRejectedValue(new Error("403"));
 await click("Scan again"); expect(container.textContent).toContain("Couldn't bring them in");
 expect(container.textContent).not.toContain("Nothing new to bring in");
});
