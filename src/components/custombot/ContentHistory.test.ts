// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { setLocale } from "@/lib/i18n";
const api = vi.hoisted(() => vi.fn());
vi.mock("@/state/store", () => ({ api }));
import { ContentHistory } from "./ContentHistory";
it("loads actual history and sends a guarded undo without messaging an assistant", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); setLocale("en");
  const host = document.createElement("div"); document.body.append(host); const root = createRoot(host); const changed = vi.fn();
  api.mockImplementation(async (path, init) => init ? {} : path.endsWith("/revision") ? { beforeText: "before", afterText: "after" } : { entries: [{ id: "revision", at: 1, canRevert: 1 }] });
  try {
    await act(async () => root.render(createElement(ContentHistory, { document: { id: "doc", text: "current" }, onChanged: changed })));
    expect(api).toHaveBeenCalledWith("/api/custombot/knowledge/documents/doc/history?summary=1");
    expect(host.textContent).not.toContain("-before");
    await act(async () => { const details = host.querySelector("details")!; details.open = true; details.dispatchEvent(new Event("toggle")); });
    expect(host.textContent).toContain("-before");
    expect(host.textContent).toContain("+after");
    await act(async () => host.querySelector("button")!.click());
    expect(api).toHaveBeenCalledWith("/api/custombot/knowledge/documents/doc/history", { method: "POST", body: JSON.stringify({ revision: "revision", expectedText: "current" }) });
    expect(changed).toHaveBeenCalledOnce();
    expect(api.mock.calls.every(([url]) => url.includes("/history"))).toBe(true);
  } finally { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); }
});
