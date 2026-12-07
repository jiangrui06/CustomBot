import { describe, expect, it } from "vitest";
import { aiConfigIdentity, includeProviderCandidates, manualAiConfig, manualAiSchema } from "./ai-adaptation.ts";
import { DEFAULT_FLEET } from "./instance-fleets.ts";
import { BUILT_IN_DRIVERS } from "./drivers/builtIn.ts";
describe("AI configuration identity and manual input", () => {
  it("covers every provider from the product fleet without claiming missing installations are discovered", () => {
    const statuses = Object.entries(DEFAULT_FLEET).map(([instanceId, config]) => ({ instanceId,
      displayName: config.displayName || BUILT_IN_DRIVERS.find(d => d.driverKind === config.driver)!.metadata.displayName,
      snapshot: { state: "unavailable" }, models: { options: [] } }));
    const rows = includeProviderCandidates([], DEFAULT_FLEET, statuses);
    expect(rows).toEqual([]);
  });
  it("requires local discovery even when a provider reports available", () => {
    const statuses = [{ instanceId: "codex", snapshot: { state: "available", authenticated: true }, models: { options: [] } }];
    expect(includeProviderCandidates([], DEFAULT_FLEET, statuses)).toEqual([]);
  });
  it("refuses managed providers even when their CLI was found", () => {
    const config = { driver: "customAcp", config: { cli: "fixture acp" } };
    const rows = includeProviderCandidates([{ instanceId: "managed", config, candidate: { id: "found", name: "Managed", driver: "customAcp", location: "fixture", source: "cli", selectable: true } }], { managed: config }, [{ instanceId: "managed", readOnly: true, snapshot: { state: "available" }, models: { options: [] } }]);
    expect(rows[0].candidate).toMatchObject({ selectable: false, reason: "managed-provider" });
  });
  it("does not equate generic ACP launcher readiness with account authentication", () => {
    const config = { driver: "customAcp", config: { cli: "fixture acp" } };
    const rows = includeProviderCandidates([{ instanceId: "custom", config, candidate: { id: "found", name: "Custom", driver: "customAcp", location: "fixture", source: "cli", selectable: true } }], { custom: config }, [{ instanceId: "custom", snapshot: { state: "available", authenticated: true }, models: { options: [] } }]);
    expect(rows[0].candidate.authenticated).toBeUndefined();
  });
  it("ignores display names and key order but distinguishes credentials and launch arguments", () => {
    const a = { driver: "customAcp", displayName: "A", config: { cli: "agent acp" }, environment: { A: "1", B: "2" } };
    expect(aiConfigIdentity(a)).toBe(aiConfigIdentity({ ...a, displayName: "B", environment: { B: "2", A: "1" } }));
    expect(aiConfigIdentity(a)).not.toBe(aiConfigIdentity({ ...a, environment: { A: "other" } }));
    expect(aiConfigIdentity(a)).not.toBe(aiConfigIdentity({ ...a, config: { cli: "agent different" } }));
  });
  it("keeps native drivers and custom ACP without adding another adapter", () => {
    expect(manualAiConfig({ name: "C", driver: "codex", cli: '"C:\\Tools\\codex.exe"' }).driver).toBe("codex");
    expect(manualAiConfig({ name: "A", driver: "customAcp", cli: "agent acp", environment: { TOKEN: "test" } }).environment).toEqual({ TOKEN: "test" });
  });
  it("requires API URL and model and rejects URL credentials, invalid env and command newlines", () => {
    for (const url of ["file:///x", "https://user:pass@example.com/v1", "https://example.com/v1?secret=x"]) expect(() => manualAiConfig({ name: "A", driver: "openai-compat", url, model: "x" })).toThrow();
    expect(() => manualAiConfig({ name: "A", driver: "openai-compat", url: "http://localhost:1234/v1" })).toThrow();
    expect(manualAiSchema.safeParse({ name: "A", driver: "customAcp", cli: "x\ny" }).success).toBe(false);
    expect(manualAiSchema.safeParse({ name: "A", driver: "customAcp", environment: { "bad key": "x" } }).success).toBe(false);
  });
});
