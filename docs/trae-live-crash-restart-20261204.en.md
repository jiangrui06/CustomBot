# Real Trae abnormal-exit recovery and send-latency acceptance

2026-12-04. CustomBot source/development preview 0.1.6, HEAD `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`, existing changes preserved. Windows and real Trae CN. This round adds isolated acceptance scripts and documentation only, with no product code changes, packaging or installed-app update.

Relevant automation passed first: 25 tests in five files (`.local/trae-live-crash-preflight.log`). Requests then originated in native CustomBot Electron group chat and executed in real Trae, without browser-front-end substitution or manual prompt/result transport.

Initially no Trae processes or active.json existed. A fresh isolated profile, unique evidence directory and authorized `PARALLEL-1796302816219/codex` project were used. The original command writes a heartbeat every 200 ms and waits for a unique release file. It appends an invocation record and exclusively creates its started file. After verifying increasing heartbeat, a live PID, absent done/release files and exactly one owned project window, only the test Trae process tree was forcibly terminated.

This is real-software abnormal-exit fault injection, not fabricated state or an observed spontaneous crash. It covers the command exiting with the process tree, not detached commands or every internal crash cause.

## Results

Trae PID **41152**, original command PID **31680**, heartbeat **9** before termination. Both exited; the original done file was absent. Task `ee3dd49b-11cc-4e8e-aa41-b41506f344fd` remained uncertain and the group turn failed rather than succeeding. Restarting isolated CustomBot preserved that task. Inspection returned **desktop-exited, recoverable=true**; native settings inspected, acknowledged and confirmed release. No lock deletion or original-command redispatch. The next task automatically restarted Trae with PID **39872**.

| Scenario | Readiness wait | Start to dispatch | Completion | Readiness retries |
| --- | ---: | ---: | ---: | ---: |
| First call after restarting Trae | 0.040 s | 16.808 s | 26.493 s | 0 |
| Next call with the same window minimized | 1.514 s | 8.303 s | 15.800 s | 0 |

Both results returned automatically, using the same new PID/window target ID and matching their respective markers. Exactly three distinct invocations were recorded: one interrupted command and two new commands. New started/done PIDs and timestamps matched; the original done file remained absent and its PID remained stopped. The interrupted command was neither retried nor reported successful.

## Evidence and limits

Run `CRASH-1796368386741`; `.local/trae-live-crash-20261204-gRiByJ/` contains report.json, verification.json, server.log, stage traces, heartbeat, native screenshot and SHA-256 evidence. Independent verification passed. Harness: `.local/trae-live-crash-20261204.mjs`; verifier: `.local/verify-trae-live-crash.mjs`, accepting the evidence directory. Taskkill's Chinese console output has encoding artifacts; exit assertions use actual PID and file checks, not that text.

Test Electron, services and Trae were closed, with no listeners on 9087/9088 or active.json. Evidence and reproducible scripts were retained; the disposable generator was removed. Production chats and project data were not modified.

This machine/version passed this injected failure and two post-recovery calls without prolonged pre-send waiting. It does not establish strict exactly-once semantics for arbitrary side effects, detached-command behavior, power-loss handling, all crash causes or all vendor versions. Desktop exit was confirmed and the lease released before a new task restarted Trae; arbitrary restart ordering is not claimed to permit unconditional release.
