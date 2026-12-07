import { createRequire } from "node:module";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
const { namedSymbol, cleanupRuns, loadZCode, copyNativeDeviceIdentity } = createRequire(import.meta.url)("./zcode-native.cjs");
const roots: string[] = [];
const root = () => { const p = mkdtempSync(join(tmpdir(), "zcode-native-test-")); roots.push(p); return p; };
afterEach(() => { vi.restoreAllMocks(); roots.splice(0).forEach(p => rmSync(p, { recursive: true, force: true })); });
it("preserves the native device identity required by billing without importing telemetry history", () => {
  const original = root(), own = root();
  const state = { deviceMid: "existing-native-device", events: ["private history"], userId: "private-user" };
  writeFileSync(join(original, "telemetry-state.json"), JSON.stringify(state));
  copyNativeDeviceIdentity(original, own);
  expect(JSON.parse(readFileSync(join(own, "telemetry-state.json"), "utf8"))).toEqual({ deviceMid: state.deviceMid });
  expect(JSON.parse(readFileSync(join(original, "telemetry-state.json"), "utf8"))).toEqual(state);
});
it("does not invent a device identity when native state is missing", () => {
  const original = root(), own = root(); copyNativeDeviceIdentity(original, own);
  expect(existsSync(join(own, "telemetry-state.json"))).toBe(false);
  writeFileSync(join(original, "telemetry-state.json"), '{}'); copyNativeDeviceIdentity(original, own);
  expect(existsSync(join(own, "telemetry-state.json"))).toBe(false);
});
it("fails closed on a changed native export or unvalidated app version", async () => {
  expect(namedSymbol('s(Tfe,"createLocalServices")', "createLocalServices")).toBe("Tfe");
  expect(() => namedSymbol('export default {}', "createLocalServices")).toThrow("runtime changed");
  const dir = root(); mkdirSync(join(dir, "resources", "app.asar"), { recursive: true });
  writeFileSync(join(dir, "resources", "app.asar", "package.json"), JSON.stringify({ version: "4.0.1" }));
  await expect(loadZCode(join(dir, "ZCode.exe"), join(dir, "runs"))).rejects.toThrow("not validated");
  expect(existsSync(join(dir, "runs"))).toBe(false);
});
it("cleans only marked runtimes whose owning process is known to have exited", () => {
  const dir = root();
  for (const [name, pid] of [["run-dead", 100], ["run-live", 101], ["run-unknown", 102], ["unrelated", 100]] as const) {
    mkdirSync(join(dir, name)); writeFileSync(join(dir, name, "owner.json"), JSON.stringify({ kind: "custombot-zcode", pid }));
  }
  mkdirSync(join(dir, "run-unmarked"));
  vi.spyOn(process, "kill").mockImplementation((pid) => { if (pid === 100) throw Object.assign(Error(), { code: "ESRCH" }); if (pid === 102) throw Object.assign(Error(), { code: "EPERM" }); return true; });
  cleanupRuns(dir);
  expect(existsSync(join(dir, "run-dead"))).toBe(false);
  for (const name of ["run-live", "run-unknown", "unrelated", "run-unmarked"]) expect(existsSync(join(dir, name))).toBe(true);
});
