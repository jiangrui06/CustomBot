import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { confirmTraeRecovery, processAlive, readTraeEndpoint, readTraeTask, traeCompletion } from "./trae-desktop-state.ts";

/** Observation only: never launches a window, sends a prompt, clicks Stop or edits a draft. */
export async function inspectTraeTask(root: string, exe?: string) {
  const task = readTraeTask(root);
  if (!task) return { task: null, recoverable: false, reason: "idle" };
  const base = { task, recoverable: false, reason: "unconfirmed", answer: undefined as string | undefined };
  if (task.phase !== "uncertain" && processAlive(task.pid)) return { ...base, reason: "adapter-waiting" };
  const endpoint = readTraeEndpoint(join(root, "endpoint.json"));
  if (!endpoint) {
    // Missing/corrupt metadata is not evidence that the native process stopped.
    try {
      const old = JSON.parse(readFileSync(join(root, "endpoint.json"), "utf8"));
      if (Number.isInteger(old.pid) && old.pid > 0 && !processAlive(old.pid) && exe && process.platform === "win32") {
        // The launched PID can exit after handing off to an existing native process.
        // Require every process of this executable to have exited as well.
        const { stdout } = await promisify(execFile)("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "$ErrorActionPreference='Stop'; @(Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -eq $env:CUSTOMBOT_RECOVERY_EXE }).Count"], { env: { ...process.env, CUSTOMBOT_RECOVERY_EXE: exe }, windowsHide: true, timeout: 5000 });
        if (stdout.trim() === "0") return { ...base, recoverable: true, reason: "desktop-exited" };
      }
    } catch { /* Keep uncertain state. */ }
    return base;
  }
  if (!task.title) return { ...base, reason: "legacy-task" };
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${endpoint.port}`, { timeout: 5000 });
  try {
    const pages = [];
    for (const page of browser.contexts().flatMap(c => c.pages())) {
      if (page.url().includes("workbench.html") && (await page.title()).includes(task.title)) pages.push(page);
    }
    if (pages.length !== 1) return { ...base, reason: "window-unconfirmed" };
    const page = pages[0];
    if (await page.locator(".core-task-tail--loading").count()) return { ...base, reason: "native-running" };
    const cards = page.locator(".core-finish-card__summary");
    const answer = await cards.count() ? traeCompletion(await cards.last().innerText({ timeout: 3000 }), task.task, false) : null;
    return answer ? { ...base, answer, recoverable: true, reason: "matched-result" } : base;
  } finally { await browser.close(); }
}

export async function recoverTraeTask(root: string, revision: string, exe?: string) {
  const observed = await inspectTraeTask(root, exe);
  if (!observed.task || observed.task.revision !== revision || !observed.recoverable ||
      (observed.reason !== "matched-result" && observed.reason !== "desktop-exited")) throw Error("原任务尚未确认或状态已变化。请重新检查；必要时在 Trae 内停止并退出原窗口，不要重新派发。");
  return confirmTraeRecovery(root, revision, { kind: observed.reason, answer: observed.answer });
}
