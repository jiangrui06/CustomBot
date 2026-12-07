import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { detectDesktopAgents } from "./desktop-agent-discovery.ts";
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach(p => rmSync(p, { recursive: true, force: true })));
describe("desktop agent discovery", () => {
  it("recognizes an installed Antigravity desktop separately from a callable runtime", () => {
    const root = mkdtempSync(join(tmpdir(), "desktop-agent-test-")); dirs.push(root);
    const exe = join(root, "Antigravity.exe"); writeFileSync(exe, "fixture");
    expect(detectDesktopAgents([exe], "", root)).toEqual([]);
    mkdirSync(join(root, "resources")); writeFileSync(join(root, "resources", "app.asar"), "fixture");
    expect(detectDesktopAgents([exe, exe], "", root)).toEqual([
      { name: "Antigravity", location: exe, config: { driver: "antigravityAgent" }, desktopOnly: true },
    ]);
  });
  it("recognizes ZCode only with its native runtime, including a custom drive install", () => {
    const root = mkdtempSync(join(tmpdir(), "desktop-agent-test-")); dirs.push(root);
    const exe = join(root, "ZCode.exe"); writeFileSync(exe, "fixture");
    expect(detectDesktopAgents([exe], "", root)).toEqual([]);
    mkdirSync(join(root, "resources", "glm"), { recursive: true });
    writeFileSync(join(root, "resources", "glm", "zcode.cjs"), "fixture"); writeFileSync(join(root, "resources", "app.asar"), "fixture");
    const [app] = detectDesktopAgents([exe, exe], "", root);
    expect(app.config.driver).toBe("customAcp"); expect(app.config.config).toEqual({ cli: expect.stringContaining("zcode-launch.ts") });
    expect(app.installKimi).toBeUndefined();
  });
  it("detects a custom drive installation and prepares the official Kimi CLI without installing", () => {
    const root = mkdtempSync(join(tmpdir(), "desktop-agent-test-")); dirs.push(root);
    const exe = join(root, "Kimi Code.exe"); writeFileSync(exe, "fixture");
    const [app] = detectDesktopAgents([exe, exe], "", root);
    expect(app.name).toBe("Kimi Code"); expect(app.installKimi).toBe(true);
    expect(app.config.driver).toBe("kimiAgent");
    expect(detectDesktopAgents([join(root, "missing.exe")], "", root)).toEqual([]);
  });
  it("reuses an installed CLI instead of downloading another copy", () => {
    const root = mkdtempSync(join(tmpdir(), "desktop-agent-test-")); dirs.push(root);
    const exe = join(root, "Kimi Code.exe"); writeFileSync(exe, "fixture");
    const [app] = detectDesktopAgents([exe], "C:/tools/kimi.cmd", root);
    expect(app.installKimi).toBeUndefined(); expect(app.config.config).toEqual({ cli: '"C:/tools/kimi.cmd"' });
  });
});
