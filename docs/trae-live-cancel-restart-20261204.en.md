# Real Trae acceptance: cancel and restart while the original command runs

Date: 2026-12-04. Source/development preview 0.1.6, HEAD `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`, existing local changes preserved. Windows and real Trae CN. This round adds acceptance scripts, evidence and documentation only; no product code changes, packaging or installed-app update.

## Procedure and results

Relevant automation passed first: 25 tests in five files (`.local/trae-live-cancel-preflight.log`). Real requests then originated in native CustomBot Electron group chat, using a fresh isolated profile and unique evidence directory in the authorized `PARALLEL-1796302816219/codex` project. No production chat changes or manual task/result transport.

1. A blocked command writes its PID, incrementing tick and timestamp every 200 ms. Its unique release file is asserted absent initially. An invocation record is appended before side effects; started/done files use exclusive creation to expose replay.
2. Stop the turn in native group chat, then restart CustomBot while leaving Trae and the original command running. PID **5192** remained unchanged, heartbeat **2 → 43**; neither release nor completion file existed and only one invocation was recorded. Another two-second interval confirmed heartbeat progress before release. Cancellation stopped CustomBot waiting, not native execution.
3. Inspection while running returned **unconfirmed, recoverable=false**. After release, the same PID completed and inspection matched original task `1d1b5af8-07df-496c-a888-3d514cb6796d` as **matched-result**. Native settings inspected, acknowledged and confirmed release. No lock deletion or task redispatch; the cancelled group turn was not marked successful.
4. Minimize the corresponding Trae window and send a new command from group B. Readiness took **1.260 s**, dispatch **8.496 s** from adapter start, completion and automatic group return **17.610 s**, with zero readiness retries. Trae PID and window target ID remained unchanged; the new task used a different native conversation.
5. Both commands executed exactly once in the observed log, PIDs **5192 and 23240**. Started/done PIDs and start timestamps matched. Independent verification passed; SHA-256 evidence was retained.

## Evidence and limits

`.local/trae-live-cancel-20261204-Sj2vbz/` contains report.json, verification.json, server.log, trace files, heartbeat/release records and native-after-recovery.png. Run ID: `LIVE-1796367921106`. `.local/trae-live-cancel-20261204.mjs` creates a unique directory and ID for each fresh run; `.local/verify-trae-live-cancel.mjs` accepts the evidence directory.

Test Electron, services and owned Trae window were closed. No listeners remained on 9087/9088 and no active.json remained. Useful evidence and reproducible scripts were retained; the disposable generator was removed.

This fills the previous run's gap caused by a leftover release file. This machine/version showed no prolonged send wait or replay of these two observable commands. It does not establish strict exactly-once semantics for arbitrary side effects, power-loss behavior, all crash causes or all versions. CustomBot was restarted; Trae hosting the still-running command was not restarted in this round.
