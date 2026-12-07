import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { detectLocalAiApps, localAiInstance, scanLocalAiApps } from "./local-ai-apps.ts";

const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });
const fixture = () => { const root = mkdtempSync(join(tmpdir(), "local-ai-")); roots.push(root); return root; };
const touch = (path: string) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, "fixture"); return path; };
describe("local AI app discovery", () => {
  it.each(["app.asar.unpacked", "app", ""])("finds the named WorkBuddy component in layout %s without executing it", layout => {
    const exe = touch(join(fixture(), "用户 目录", "WorkBuddy.exe"));
    const cli = touch(join(dirname(exe), "resources", layout, "cli/dist/codebuddy-lite-wb.mjs"));
    const app = detectLocalAiApps({platform:"win32",env:{},paths:[exe],traeCli:[]})[0];
    expect(app).toMatchObject({state:"ready",cli});
    expect(app.runtimePaths).toContain(cli);
  });
  it("reports bounded checked component paths for incomplete installations", () => {
    const exe=touch(join(fixture(),"WorkBuddy.exe"));
    const app=detectLocalAiApps({platform:"win32",env:{},paths:[exe],traeCli:[]})[0];
    expect(app.state).toBe("component-missing");expect(app.runtimePaths).toHaveLength(6);
  });
  it("creates a separate personal desktop connection without requiring enterprise CLI", () => {
    const exe = touch(join(fixture(), "Trae CN.exe"));
    const app = detectLocalAiApps({ platform: "win32", env: {}, paths: [exe], traeCli: [] })[1];
    const instance = localAiInstance(app, "desktop");
    expect(instance.driver).toBe("customAcp");
    expect((instance.config as {cli: string}).cli).toContain("trae-desktop-launch.ts");
    expect((instance.config as {cli: string}).cli).toContain(exe);
    expect((instance.config as {cli: string}).cli).not.toContain("--acp");
  });
  it("distinguishes an installed desktop from a usable runtime", () => {
    const root = fixture(); touch(join(root, "WorkBuddy", "WorkBuddy.exe")); touch(join(root, "Trae", "Trae.exe"));
    const options = { platform: "win32", env: { ProgramFiles: root }, traeCli: [] };
    expect(detectLocalAiApps(options).map(a => a.state)).toEqual(["component-missing", "component-missing"]);
    touch(join(root, "WorkBuddy", "resources/app.asar.unpacked/cli/dist/codebuddy-lite-wb.mjs"));
    expect(detectLocalAiApps(options)[0].state).toBe("ready");
  });
  it("finds non-default installs and keeps command arguments quoted", () => {
    const root = fixture(); const exe = touch(join(root, "Other place", "WorkBuddy.exe"));
    touch(join(dirname(exe), "resources/app.asar.unpacked/cli/dist/codebuddy-lite-wb.mjs"));
    const app = detectLocalAiApps({ platform: "win32", env: {}, paths: [exe], traeCli: [] })[0];
    const config = localAiInstance(app);
    expect(config.driver).toBe("customAcp"); expect(JSON.stringify(config)).not.toContain("D:/CustomBot/.local");
    expect((config.config as { cli: string }).cli).toContain(`"${exe}"`);
  });
  it("discovers the official Trae CLI without needing its desktop", () => {
    const cli = touch(join(fixture(), "traecli.exe"));
    const app = detectLocalAiApps({ platform: "win32", env: {}, traeCli: [cli] })[1];
    expect(app.state).toBe("ready"); expect(localAiInstance(app).config).toEqual({ cli: `"${cli}" --acp` });
  });
  it("does not claim missing or unsupported apps are connected", () => {
    const apps = detectLocalAiApps({ platform: "win32", env: {}, traeCli: [] });
    expect(apps.every(a => a.state === "not-found")).toBe(true);
    expect(() => localAiInstance(apps[0])).toThrow();
    expect(detectLocalAiApps({ platform: "linux", env: {}, traeCli: [] })[0].state).toBe("unsupported");
  });
  it("rejects relative paths and command injection characters", async () => {
    await expect(scanLocalAiApps("relative.exe")).rejects.toThrow();
    await expect(scanLocalAiApps('C:\\bad"path.exe')).rejects.toThrow();
  });
  it("rejects a missing manual executable instead of silently using another install", async () => {
    await expect(scanLocalAiApps(join(fixture(), "WorkBuddy.exe"))).rejects.toThrow("does not exist");
    await expect(scanLocalAiApps(touch(join(fixture(), "other.exe")))).rejects.toThrow("Select a WorkBuddy");
  });
});
