import { describe, expect, it } from "vitest";
import { modelSwitchGuard } from "../../shared/model-switch-guard.ts";
import { createConnectionRevisions } from "./connection-revisions.ts";

describe("reviewed model switches", () => {
  it("keeps a stable opaque revision and changes it for keys, endpoints and accounts", () => {
    const revision = createConnectionRevisions();
    const config = (apiKey: string, baseUrl = "http://localhost:8080") => ({
      driver: "openai-compat" as const, config: { apiKey, baseUrl },
    });
    const state = { state: "available" as const, authenticated: true };
    const first = revision("work", config("fixture-key"), state);
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(revision("work", { driver: "openai-compat", config: { baseUrl: "http://localhost:8080", apiKey: "fixture-key" } }, state)).toBe(first);
    expect(revision("other", config("fixture-key"), state)).not.toBe(first);
    const next = revision("work", config("changed"), state);
    expect(next).not.toBe(first);
    const moved = config("changed", "http://localhost:8081");
    const endpoint = revision("work", moved, state);
    expect(endpoint).not.toBe(next);
    const account = { ...state, account: { email: "test@example.invalid" } };
    const signedIn = revision("work", moved, account);
    expect(signedIn).not.toBe(endpoint);
    expect(revision("work", undefined)).toBeUndefined();
    expect(revision("work", moved, account)).not.toBe(signedIn);
  });

  it("rejects a delayed account snapshot and allows switching away from an unavailable engine", () => {
    const revision = createConnectionRevisions();
    const config = { driver: "openai-compat" as const };
    const status = (organization: string) => ({ state: "available" as const, account: { organization } });
    const old = status("Original");
    const live = status("Updated");
    revision("work", config, live);
    const delayed = revision("work", config, old);
    expect(revision("work", config, live)).not.toBe(delayed);
    // A shadow entry is returned as unavailable and has no live registry snapshot.
    const shadow = revision("missing", config, { state: "unavailable", reason: "not installed" });
    expect(revision("missing", config, undefined)).toBe(shadow);
  });

  it("binds effort, connection, scope and only the affected permissions", () => {
    const current = { modelSelection: { instanceId: "from", model: "a" }, approvalMode: "full" as const };
    const profile = { ...current, approvalMode: "ask" as const };
    const selection = { instanceId: "to", model: "b" };
    const rev = (id: string) => id + "-v1";
    const thread = modelSwitchGuard(rev, current, profile, selection, false);
    expect(modelSwitchGuard(rev, current, current, selection, false)).toBe(thread);
    expect(modelSwitchGuard(rev, profile, profile, selection, false)).not.toBe(thread);
    expect(modelSwitchGuard(rev, current, profile, { ...selection, effort: "high" }, false)).not.toBe(thread);
    for (const key of ["from", "to"]) {
      expect(modelSwitchGuard(id => id === key ? "v2" : rev(id), current, profile, selection, false)).not.toBe(thread);
    }
    const both = modelSwitchGuard(rev, current, profile, selection, true);
    expect(both).not.toBe(thread);
    expect(modelSwitchGuard(rev, current, current, selection, true)).not.toBe(both);
  });
});
