import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

it("answers the version probe without launching the supplied executable or native services", async () => {
  // Node would reject the native Electron service code if the wrapper accidentally launched it.
  const { stdout, stderr } = await promisify(execFile)(process.execPath, ["--experimental-strip-types",
    fileURLToPath(new URL("./zcode-launch.ts", import.meta.url)), process.execPath, "--version"], { timeout: 5000, windowsHide: true });
  expect(stdout.trim()).toBe("CustomBot ZCode ACP adapter 0.1.0");
  expect(stderr).not.toContain("Error");
});

it("does not report a healthy adapter when the configured executable is missing", async () => {
  await expect(promisify(execFile)(process.execPath, ["--experimental-strip-types",
    fileURLToPath(new URL("./zcode-launch.ts", import.meta.url)), fileURLToPath(new URL("./missing-zcode-fixture.exe", import.meta.url)), "--version"], { timeout: 5000, windowsHide: true }))
    .rejects.toMatchObject({ code: 1, stderr: expect.stringContaining("ZCode installation was not detected") });
});
