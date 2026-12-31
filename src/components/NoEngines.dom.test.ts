// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";

const fixture = vi.hoisted(() => ({ refreshInstances: vi.fn(), dispatch: vi.fn() }));
vi.mock("@/state/store", () => ({ useStore: () => ({
  ...fixture,
  state: { instances: [{ instanceId: "local-api", access: "api", install: {}, snapshot: { state: "missing" } }] },
}) }));
vi.mock("./DesktopCapabilities", () => ({ WindowDragStrip: () => null }));
vi.mock("./EngineSetup", () => ({ EngineSetup: () => null, installCommandFor: () => null }));
vi.mock("./ProviderIcons", () => ({ InstanceProviderMark: () => null }));
import { NoEngines } from "./NoEngines";

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it.each([false, true])("distinguishes a failed probe from having no ready provider (remote=%s)", async remote => {
  vi.stubGlobal("ogb", { remoteClient: { active: remote } });
  const pending = Promise.withResolvers<void>();
  fixture.refreshInstances.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(undefined);
  await act(async () => root.render(createElement(NoEngines)));
  const button = host.querySelector<HTMLButtonElement>("[data-engine-recheck]")!;
  await act(async () => button.click());
  expect(button.disabled).toBe(true);
  expect(fixture.refreshInstances).toHaveBeenCalledWith({ reportErrors: true });
  await act(async () => { pending.reject(new Error("offline")); });
  expect(button.disabled).toBe(false);
  expect(host.querySelector('[role="alert"]')?.textContent).toBe(t("onboarding.engines.error"));
  expect(Boolean(host.querySelector("[data-no-engines-api-keys]"))).toBe(!remote);
  await act(async () => button.click());
  expect(host.querySelector('[role="alert"]')).toBeNull();
  expect(host.querySelector('[role="status"]')?.textContent).toBe(t("model.noProviders"));
  expect(fixture.refreshInstances).toHaveBeenCalledTimes(2);
});
