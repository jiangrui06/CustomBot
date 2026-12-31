import { spawn } from "node:child_process";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { waitForExit } from "./cleanup.ts";
import { hostTimeout } from "./host-timeout.ts";

/** Both goal suites must talk to their own child, even if another process
 * picked the probed port before listen(). Never let a stalled probe own the hook. */
export async function launchGoalServer(root: string, home: string, port: number, staticDir?: string) {
  const child = spawn(process.execPath, [join(root, "server", "index.ts")], {
    cwd: root, windowsHide: true,
    env: {
      PATH: process.env.PATH, SystemRoot: process.env.SystemRoot,
      HOME: home, USERPROFILE: home,
      OMB_PORT: String(port), OMB_WEBHOOK_PORT: String(port + 1),
      OMB_DISABLE_ANNOUNCEMENTS: "1", OMB_DISABLE_MODEL_MANIFEST_FETCH: "1",
      ...(staticDir ? { OMB_STATIC_DIR: staticDir } : {}),
    },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let stderr = "", failure: Error | undefined;
  child.on("error", error => { failure = error; });
  child.stderr.on("data", chunk => { stderr = (stderr + chunk).slice(-4096); });
  const deadline = Date.now() + hostTimeout(30_000);
  let reason = "no response";
  try {
    while (Date.now() < deadline) {
      if (failure) throw failure;
      if (child.exitCode !== null || child.signalCode !== null) {
        throw new Error(`Goal server exited ${child.exitCode ?? child.signalCode}: ${stderr}`);
      }
      try {
        const response = await fetch(`http://127.0.0.1:${port}/api/health`, {
          signal: AbortSignal.timeout(1_000), redirect: "error",
        });
        const health = await response.json() as { app?: string; pid?: number };
        if (response.ok && health.app === "openmausbot" && health.pid === child.pid && child.pid) return child;
        reason = `unexpected health response (${response.status}, pid ${health.pid})`;
      } catch (error) { reason = String(error); }
      await delay(100);
    }
    throw new Error(`Goal server ${child.pid} was not ready: ${reason}. ${stderr}`);
  } catch (error) {
    await waitForExit(child, { signal: "SIGTERM" });
    throw error;
  }
}
