# Fault, concurrency and sustained-run acceptance — 2026-12-03

[简体中文](fault-soak-20261203.zh-CN.md) / [繁體中文](fault-soak-20261203.zh-TW.md). Supplements [reliability acceptance](reliability-20261203.en.md); subsequent findings supersede older unverified lists.

## Scope

Current D:\CustomBot source-development Electron 0.1.5, isolated profile `.local/reliability-20261203/fault-and-soak/data`, authorized project `.local/trae-group-acceptance/project`. No production chat changes, branches, commits, packages or installed-application update. This follow-up adds real acceptance evidence without changing product code.

The user selected 30 minutes; no whole-machine power operation. Fault preflight passed 140 tests across 3 files: `.local/reliability-20261203/fault-preflight.log`.

## Completed real fault and concurrency cases

1. **Trae crash:** Verified no pre-existing Trae process. After dispatch from native group UI, verified only the test project window and force-terminated its process tree. Task `7898a739-557f-468d-b8a8-f31e75100477` stayed unresolved. Inspection confirmed desktop-exited; explicit native recovery confirmation released it. The expected artifact was absent, so the original task was not claimed successful or redispatched.
2. **Service failure during execution:** After dispatching task `25e8a64c-e1cb-409d-91a1-7d3cfc7f9ec8`, terminated only the test adapter and isolated service, leaving Trae running. Restarting the same profile retained the original task and revision without a new task. Native execution later exclusively created its artifact; after matched-result and file verification, native UI confirmation recovered it.
3. **Two providers competing for one project:** Native desktop submitted same-directory writes to Trae and Codex groups. Codex displayed the real project-file-operation waiting state. `concurrency-1796288258741.jsonl` contains exactly four events: Trae start/end, Codex start/end, with Codex starting after Trae ended. Requests overlapped while same-directory execution was serialized. This verifies this provider combination's project lease, not a universal filesystem lock against external writers.

Evidence: `.local/reliability-20261203/fault-and-soak/fault-report.json` and `soak-report.json`. Read-only `PRAGMA quick_check` returned ok for `messages.db`, `runtime.db`, `bursts.db` and `custombot-knowledge.db`; see `database-check.json`.

## Sustained observation

Started at 16:58:54 Beijing time, targeting 30 minutes. Checks approximately every 10 seconds cover service health, group state and artifact contents; approximately every 5 minutes a real read-only task alternates between Codex and Trae. The same script waits during model calls, so health sampling is not strictly periodic or uninterrupted. Final status depends on finishedAt, elapsedMs, samples and heartbeats in `soak-report.json`; without finishedAt it is still running, not passed.

**Final result: passed.** Finished at 17:28:57, lasting 1,802,986 ms (approximately 30 minutes 3 seconds). All 171 health samples and 5 real-provider checks succeeded (3 Codex, 2 Trae); terminal replies were verified with turnTerminal=true and turnSucceeded=true. Combined local health/group HTTP reads had median 8 ms, P95 12 ms and maximum 14 ms; these are not model response times. The shared artifact remained unchanged and no active.json remained.

Trae checks at minutes 10 and 20 used the same PID 23584 and target `031B25366DCF3F4D7F1CDB4277D7363B`, with one project window. Initial, midpoint and pre-close resource snapshots are retained without claiming absence of long-term leaks. All four databases passed a second integrity check after observation. See `final-summary.json`, `native-heartbeat2.json`, `native-heartbeat4.json` and `cleanup.json`. The test service, its children and Electron ended; the dedicated Trae window was closed after verifying no active task or draft.

## Limits

Process termination is not machine power loss: disk-cache loss, filesystem damage, UPS and physical power failure were not tested. Thirty minutes cannot establish multi-day stability. Results apply to this Windows installation and current Trae/Codex combination, not every provider or platform. Real local authentication and quota were used. Recovery does not undo external effects. Test-window cleanup checks for active work and drafts first.
