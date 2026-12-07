# Trae conversation isolation after restart and cancellation recovery

2026-12-04. Windows CustomBot source/development build 0.1.6, Trae CN 3.4.28, Node 24.20.0. No packaging, commit or installed-app update; existing changes preserved.

## Real finding and fix

After initial restart checks passed, a follow-up was safely rejected. Fully restored Trae puts the same `data-session-id` on sidebar task items, chat containers and message lists. Searching all such nodes incorrectly treated the target as ambiguous.

`server/trae-desktop-conversation.ts` now restricts navigation and existing-task enumeration to sidebar task items. It does not click content nodes or relax uniqueness checks. `server/trae-desktop-conversation.test.ts` adds a regression with three node types sharing one ID. Automation passed **19 tests in 4 files**; `tsc -p tsconfig.server.json` passed, followed by a complete real rerun.

## Real workflow and results

A fresh isolated profile used the authorized `.local/trae-group-acceptance/project/PARALLEL-1796302816219/trae` project, prefix `RST-1796366158410`. All requests originated in native CustomBot Electron group composers and replies returned automatically. No tasks/results were manually pasted into/from Trae. Scripts append an execution record immediately on startup, then exclusively create started/done files, exposing replay attempts. No provider credentials were copied.

1. **Both applications restarted: passed.** A executed one command and received a conversation canary. Isolated CustomBot was closed; the owned Trae process was terminated only after completion with no active hold, then restarted. Trae PID changed **27408→24932**. B used a new native conversation, returned UNKNOWN, excluded A's canary from its chat body, and did not replay the old command.
2. **A follow-up after restart: passed.** A received its own CustomBot-supplied history in a fresh native conversation and recalled its canary, without B's task marker or rerunning previous commands.
3. **Cancel waiting, restart CustomBot, confirm original result: passed.** While real Node PID **43668** waited on an external barrier, the native group turn was stopped. After CustomBot restarted, Trae and the original command remained alive; task `eff46687-a201-4bb3-a4d8-74674c9c507c` remained uncertain. Inspection returned `unconfirmed`, not recoverable. Releasing the barrier completed the original command; inspection became `matched-result`. Native settings inspection, checkbox and confirmation released the hold without manual lock deletion.
4. **B isolation and no replay after recovery: passed.** B bound a fresh native conversation and returned UNKNOWN, excluding both A's initial canary and the cancellation-turn canary. All four commands had exactly one startup record each, with matching PID/time in completion files. The cancelled group turn was not marked successful.

Native IDs: A before restart `6b125f6f8764ce17e66c9e61`; B after restart `6b125f9bdf2bc385d3ad6c2b`; resumed A `6b125faadf2bc385d3ad6c34`; B after cancellation recovery `6b12603edf2bc385d3ad6c43`. All four differ, as expected when rebinding after process restarts.

## Evidence, cleanup and limits

`.local/trae-context-restart-20261204/` contains `report.json`, `verification.json`, `native-after-recovery.png`, `server.log`, and initial refusal evidence. Automation logs: `.local/trae-context-restart-preflight.log`, `trae-context-restart-typecheck.log`. Harness: `.local/trae-context-restart-20261204.mjs`; independent verification: `.local/verify-trae-context-restart-20261204.mjs`, checking IDs, canaries, cancellation state, invocation counts and SHA-256 hashes.

The first attempt executed only two commands; its cancellation command never started. The harness waited only for a started file and timed out; this evidence is retained, and subsequent runs fail fast on error events. An incidental isolated incident-notification window was cleaned up. The rerun set `OMB_CHIEF_INCIDENT_TURNS_PER_HOUR=0` only in its isolated environment to avoid unrelated notification work; production settings were unchanged.

The final post-recovery turn spent about two minutes waiting for pre-dispatch readiness before succeeding. The cause remains unconfirmed; immediate recovery is not claimed. A final diagnostic inspection encountered normal acceptance cleanup closing the window, not a Trae crash. Test Electron, services and Trae were closed; ports 9087/9088 had no listeners and no active.json remained. Useful evidence was retained.

These results cover this machine/version, normal restart of both applications, CustomBot restart after cancelling waiting, and no replay of four observable commands. They do not establish strict exactly-once behavior for arbitrary side effects, power loss, all crash causes or all vendor versions. Shared project files and vendor-wide memory are not an isolation sandbox.

Follow-up: send readiness was fixed and validated with a real minimized window; the historical incident still cannot be uniquely attributed. See [send readiness investigation](trae-send-wait-20261204.en.md).
