import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("@/state/store-select", () => ({ useStoreActions: () => ({ refreshInstances: vi.fn() }) }));
import { LocalAiApps } from "./LocalAiApps";
it("renders an accessible discovery section and rescan action before async discovery", () => {
  const html = renderToStaticMarkup(createElement(LocalAiApps));
  expect(html).toContain('aria-label="Local AI apps"');
  expect(html).toContain("Scan again");
  expect(html).toContain("real reply check");
});
