import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { discoverAi } from "./ai-adaptation.ts";
import * as inventory from "./local-ai-apps.ts";

const folders: string[] = [];
function folder() {
  const dir = mkdtempSync(join(tmpdir(), "ai-discovery-"));
  folders.push(dir);
  return dir;
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true });
});

it.runIf(process.platform === "win32")("finds a CLI added to the registered PATH on the next scan without restarting", async () => {
  const dir = folder();
  const cli = join(dir, "codex.CMD");
  writeFileSync(cli, "@exit /b 0");
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(Error("offline")));
  vi.spyOn(inventory, "windowsAiInventory")
    .mockResolvedValueOnce({ executables: [], dirs: [] })
    .mockResolvedValueOnce({ executables: [], dirs: [dir] });
  expect((await discoverAi({})).some(i => i.candidate.location === cli)).toBe(false);
  expect((await discoverAi({})).some(i => i.candidate.location === cli)).toBe(true);
});

it.runIf(process.platform === "win32")("a folder scan stays local and distinguishes GUI-only Claude from the CLI", async () => {
  const dir = folder();
  const exe = join(dir, "Claude.exe");
  writeFileSync(exe, "fixture");
  mkdirSync(join(dir, "resources"));
  writeFileSync(join(dir, "resources", "app.asar"), "fixture");
  const readWindows = vi.spyOn(inventory, "windowsAiInventory");
  const probe = vi.fn();
  vi.stubGlobal("fetch", probe);
  const rows = await discoverAi({}, dir);
  expect(rows.map(i => i.candidate)).toEqual([expect.objectContaining({ name: "Claude", location: exe, selectable: false, reason: "missing-runtime" })]);
  expect(readWindows).not.toHaveBeenCalled();
  expect(probe).not.toHaveBeenCalled();
});
