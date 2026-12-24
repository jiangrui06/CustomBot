import { afterEach, expect, it, vi } from "vitest";
vi.mock("./env-path.ts", async importOriginal => ({ ...await importOriginal<typeof import("./env-path.ts")>(),
  findCliCandidates: (command: string) => ["kimi", "server/testing/fake-claude-cli.ts"].includes(command) ? ["server/testing/fake-claude-cli.ts"] : command === "missing-agent.exe" ? ["C:/absent/missing-agent.exe"] : [],
}));
vi.mock("./desktop-agent-discovery.ts", () => ({ scanDesktopAgents: async () => [{ name: "Kimi Code", location: "E:/Kimi Code/Kimi Code.exe",
  config: { driver: "kimiAgent", displayName: "Kimi Code", config: { cli: '"server/testing/fake-claude-cli.ts"' } } }] }));
vi.mock("./local-ai-apps.ts", () => ({ windowsAiInventory: async () => ({ executables: [], dirs: [] }), scanLocalAiApps: async () => [], localAiInstance: vi.fn() }));
import { discoverAi } from "./ai-adaptation.ts";
afterEach(() => vi.unstubAllGlobals());
it.runIf(process.platform === "win32")("deduplicates CLI and desktop discoveries while retaining the recognizable desktop name", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => { throw Error("offline"); }));
  const rows = (await discoverAi({})).filter(row => row.config?.driver === "kimiAgent");
  expect(rows).toHaveLength(1);
  expect(rows[0].candidate).toMatchObject({ name: "Kimi Code", source: "desktop", location: "E:/Kimi Code/Kimi Code.exe" });
});
it.runIf(process.platform === "win32")("does not rename a person's configured instance when its desktop is discovered", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => { throw Error("offline"); }));
  const rows = (await discoverAi({ personal: { driver: "kimiAgent", displayName: "My Kimi", config: { cli: '"server/testing/fake-claude-cli.ts"' } } })).filter(row => row.config?.driver === "kimiAgent");
  expect(rows).toHaveLength(1); expect(rows[0].candidate.name).toBe("My Kimi"); expect(rows[0].instanceId).toBe("personal");
});
it.runIf(process.platform === "win32")("uses the desktop label for the default preconfigured provider while retaining its identity", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => { throw Error("offline"); }));
  const rows = (await discoverAi({ kimiAgent: { driver: "kimiAgent", config: { cli: '"server/testing/fake-claude-cli.ts"' } } })).filter(row => row.config?.driver === "kimiAgent");
  expect(rows).toHaveLength(1); expect(rows[0].candidate.name).toBe("Kimi Code"); expect(rows[0].instanceId).toBe("kimiAgent");
});

it("retains a missing CLI only for repair and excludes inactive preset API URLs", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => { throw Error("offline"); }));
  const rows = await discoverAi({
    api: { driver: "openai-compat", config: { url: "https://api.openai.com/v1" } },
    stale: { driver: "codex", config: { cli: "missing-agent.exe" } },
  });
  expect(rows.filter(row => row.instanceId)).toMatchObject([{
    instanceId: "stale",
    candidate: {
      source: "configured", location: "missing-agent.exe", selectable: false,
      reason: "path-missing", setupInstanceId: "stale",
    },
  }]);
});
