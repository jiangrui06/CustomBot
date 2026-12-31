// The PR check and the Windows reproduction use the same suite and verdict.
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const recovery = "server/automatic-recovery.e2e.test.ts";
const checks = {
  recovery: {
    [recovery]: [
      "recovers once on the same thread with its history and permissions, leaving the bot default and sibling unchanged",
      "allows a manual retry in the same project after a proven non-start with backups disabled",
      "does not recover a superseded turn after Stop",
      "does not automatically replay when 'partial output'",
    ],
    "server/room-coordination.e2e.test.ts": [
      "summarizes once after a restart between a completed member's receipt and its project release",
      "keeps a dispatched member's unresolved project lease across a restart without replaying its writes",
      "stops awaiting on Stop in the source room, and stop means stop: the running downstream turn ends too, and nothing resumes the room",
    ],
  },
  integrity: {
    "server/host/check-work.test.ts": [
      "readVerdict never approves a malformed or contradictory verdict: Pass rate: 0% (0/10)",
      "readVerdict never approves a malformed or contradictory verdict: PASS - 2 tests failed",
    ],
    "server/check-work.e2e.test.ts": [
      "checks a finished answer with the named bot, has the issues fixed, and ends on the fixed answer with one checked line; off, nothing changes",
    ],
    "server/delete-bot-memory.e2e.test.ts": [
      "removes only a permanently deleted bot's archived memory and knowledge bindings before same-id recreation",
      "only rolls back an untouched first creation and preserves a second window's memory",
    ],
    "src/components/custombot/KnowledgeDialog.test.ts": [
      "shows only the new library after creation even if the previous library responds last",
      "ignores a delayed response after switching and keeps a new note in its original library",
      "keeps newer input while acknowledging the old document and guards a continuation",
      "keeps newer textarea while acknowledging the old document and guards a continuation",
      "confirms a lost new document response by operation and refreshes the list without another POST",
      "rejects a mismatched receipt, preserves the form and uses the same request for a manual retry",
      "retains the first operation through offline edits until a guarded continuation is possible",
    ],
    "server/host/project-turns.test.ts": [
      "separates non-start cleanup from backup admission for 'failed before prompt'",
      "separates non-start cleanup from backup admission for 'superseded by Stop'",
      "separates non-start cleanup from backup admission for 'spawn node EAGAIN'",
      "retains a dispatched hold without matching proof, with a bound turn true",
      "retains a dispatched hold without matching proof, with a bound turn false",
      "drops a claim on cancellation or any setup exception before dispatch, but cannot send after release",
    ],
    "server/managed-desktop-cleanup.test.ts": [
      "keeps a turn's original project lease when a browser capability claims another resource",
    ],
    "server/project-folder-lease.test.ts": [
      "protects overlapping parent and child folders and ignores late releases from an older generation",
    ],
    "server/project-lease-store.test.ts": [
      "arbitrates overlapping folders across server instances and retains uncertain releases",
      "keeps a killed process's committed lease until explicit recovery, then permits a new process",
    ],
    "scripts/custombot-quality.test.mjs": [],
  },
  retries: {
    "server/routes/bots-create.test.ts": [
      "retrying the New bot form returns only the original bot after simultaneous requests and a roster reload",
      "retrying the New bot form revokes automatic rollback when only private conversation notes change in an initialized workspace",
    ],
    "server/routes/bot-memory.test.ts": [
      "the bot-memory module through the route table refuses a creation template over a second window's saved memory",
    ],
    "src/lib/create-configured-bot.test.ts": [
      "configured bot creation never deletes a replayed bot when the setup response is lost",
      "configured bot creation conditions cleanup on the original creation version and never falls back to an unconditional delete",
    ],
    "src/components/custombot/knowledge-draft.test.ts": [
      "confirms a missing publish response from its own cleared revision and rebases the following edit",
      "checks a publication again after reconnect before edit",
      "checks a publication again after reconnect before retry",
      "never adopts a different window's revision even when the published content matches",
    ],
    "server/routes/knowledge.test.ts": [
      "protects imports by default, guards overwrites by observed version and never recreates a deleted target",
      "restores only local owner's drafts after restart and rejects stale save, cancel and draft updates",
    ],
    "src/components/custombot/ProjectDialog.test.ts": [
      "reuses one project operation across a lost response and starts only the recovered thread",
    ],
    "src/lib/drafts.test.ts": [
      "keeps another window's newer draft and the first task's retry through reload",
      "respects another window's edit and clear before the text save timer fires",
      "does not flush an old pending clear over another window's newer saved text",
    ],
    "src/components/ModelPicker.test.ts": [
      "EffortRow guards effort changes against the rendered model, defaults and account",
      "EffortRow edits default reasoning without taking over an independently pinned conversation",
      "OpenCode model variants guards variant picks and clearing against the model shown before the click",
    ],
    "server/default-reasoning.e2e.test.ts": [
      "keeps independent models when saving default reasoning and rejects a delayed second write",
    ],
    "src/components/custombot/KnowledgeGraph.test.ts": [
      "uses names outside the memory overview to reject ambiguous and shadowed links",
    ],
    "server/knowledge-citation.test.ts": [
      ...["before", "after", "inline"].map(place => `excludes multi-token image payloads ${place} the hit before ranking or taking a snippet`),
      "repairs old image search projections once without changing saved text, history or other rows",
    ],
    "server/group-goal-run.e2e.test.ts": [
      "goal-driven channel runs commits one project on concurrent retries and refuses conflicting requests or changed rooms",
    ],
    "server/group-goal-run-one-on-one.e2e.test.ts": [
      "one-on-one goal runs (a room of one) works in its own chat until the bot reports the goal done, and the marker never shows",
    ],
  },
};

// A clean exit alone is insufficient if Vitest excludes a file or skips a required case.
export function inspectReport(report, files, filtered) {
  return Object.entries(files).map(([file, required]) => {
    const suites = report.testResults.filter(entry => relative(root, resolve(root, entry.name)).replaceAll("\\", "/") === file);
    const suite = suites.length === 1 ? suites[0] : undefined;
    const tests = suite?.assertionResults ?? [];
    const passed = tests.filter(test => test.status === "passed");
    // A renamed test, a duplicate full name, or a skipped case must never satisfy a required check.
    const missing = required.filter(name => {
      const matches = tests.filter(test => (test.fullName ?? test.title) === name);
      return matches.length !== 1 || matches[0].status !== "passed";
    });
    const failed = tests.filter(test => test.status === "failed");
    const ok = suite?.status === "passed" && passed.length > 0 && !missing.length && !failed.length
      && (filtered || passed.length === tests.length);
    return { file, ok, passed: passed.length, failed: failed.length, skipped: tests.length - passed.length - failed.length, missing, status: suite?.status ?? "missing" };
  });
}

function run() {
  const dir = mkdtempSync(join(process.env.RUNNER_TEMP || tmpdir(), "custombot-quality-"));
  console.log(`Regression reports: ${dir}`);
  const vitest = join(dirname(fileURLToPath(import.meta.resolve("vitest/package.json"))), "vitest.mjs");
  const env = { ...process.env, OMB_VITEST_WORKERS: "1", OMB_VITEST_E2E: "", OMB_VITEST_SUBSET: "" };
  const summary = ["## CustomBot Windows regressions", "", `Node ${process.version} · ${process.platform} · ${process.arch}`, ""];
  for (const [group, files] of Object.entries(checks)) {
    const output = join(dir, group + ".json");
    const filter = group === "recovery" ? ["-t", Object.values(files).flat().map(name => `^${RegExp.escape(name)}$`).join("|")] : [];
    const args = ["run", ...Object.keys(files), ...filter, "--reporter=default", "--reporter=json", "--outputFile.json=" + output];
    console.log(`Running ${group} tests`);
    const result = spawnSync(process.execPath, [vitest, ...args], { cwd: root, env, stdio: "inherit", windowsHide: true });
    summary.push(`### ${group} · Vitest exit ${result.status ?? result.signal ?? "unavailable"}`, "");
    try {
      const report = JSON.parse(readFileSync(output, "utf8"));
      const rows = inspectReport(report, files, filter.length > 0);
      for (const row of rows) {
        const reason = row.missing.length ? `, required passes missing: ${row.missing.join(", ")}` : "";
        summary.push(`- ${row.ok ? "PASS" : "FAIL"} ${row.file} · ${row.passed} passed, ${row.failed} failed, ${row.skipped} ${filter.length ? "filtered or skipped" : "skipped"} (${row.status})${reason}`);
      }
      if (result.status !== 0 || !report.success || rows.some(row => !row.ok)) process.exitCode = 1;
    } catch (error) {
      console.error(result.error ?? error);
      summary.push("- FAIL Missing or unreadable Vitest report. See the test log.");
      process.exitCode = 1;
    }
    summary.push("");
  }
  const markdown = summary.join("\n");
  console.log(markdown);
  writeFileSync(join(dir, "summary.md"), markdown);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run();
