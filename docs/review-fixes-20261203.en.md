# Review fixes and acceptance — 2026-12-03

[简体中文](review-fixes-20261203.zh-CN.md) / [繁體中文](review-fixes-20261203.zh-TW.md)

Updated existing D:\CustomBot, baseline 74bcbf9976815d24aa678d556ab9cbcbf30c8dfa, source/development version 0.1.5. Existing edits retained; no branch, commit, package or installed-app update.

## Changes

1. Runtime SQLite busy no longer synchronously waits one second. Claims yield to the existing asynchronous wait; releases retry against the exact owner while retaining durable protection. Other errors are not disguised as busy. Unflushed releases at shutdown leave durable holds for recovery rather than deleting them optimistically.
2. Polling backs off from 100 ms to at most 1,000 ms with existing cancellation and queue semantics; no additional scheduler.
3. Progress deduplication compares evidence snapshots and copies turn outcomes. Group message/tool changes trigger coalesced 250 ms updates; finish cancels timers and writes final evidence. Attachment registration is still not disk verification.
4. Reused the existing Windows CreationDate pattern: a process created after a persisted claim cannot be its original owner despite matching PID. Identity queries are asynchronous and unknown/error remains conservative. Query outside the transaction, then recheck the unchanged record inside it; explicit confirmation of native termination remains required. Other platforms retain conservative PID checks. Actual OS PID reuse was not induced.
5. PATH timing is measured after enumeration; successful provider checks now report diagnostics. Explicit local connection refusal means not listening, while HTTP failures/timeouts remain failures.
6. Source-specific cache updates revoke vanished candidates while preserving untouched partial-scan sources. Scan generations reject stale overlapping responses. Candidate removal or program metadata changes during verification prevent commit.
7. Turn outcomes have three-language labels; lease inspection shows service session, task ID and held minutes at inspection.

## Basis

Reviewed [SQLite result codes](https://www.sqlite.org/rescode.html) and [Microsoft Win32_Process](https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-process) on 2026-12-03. Reused TurnResources, SQLite, store.onChange and existing browser-process identity patterns without new third-party code/dependencies. No timeout deletion or automatic PID-only unlock. Creation time adds evidence for PID reuse; unknown identity is not treated as exited.

## Automation

143 combined tests across 14 files passed. The diagnostic component passed 11 tests after one additional case (10 overlap the combined run). Backend/frontend TypeScript and development build passed, retaining existing chunk-size/dependency-comment warnings.

Evidence: `.local/review-fixes-20261203/regression.log`, `diagnostic-ui-tests.log`, `server-types.log`, `ui-types.log`, `build.log`. Coverage includes real SQLite child-process contention, responsive waiting, deferred release, unknown/mismatched identity, same-turn evidence, source caches and overlapping scans.

## Native desktop acceptance

- `goal-native-report.json`: a real Codex goal started from a native CustomBot group. While an isolated helper held the lease database write transaction, the group visibly waited and health responded in 22 ms. Releasing the transaction allowed automatic progress. New tool evidence appeared while the goal was still working; final artifact contents matched, an actual Node test passed (1 pass, 0 failures), and two files were delivered automatically. The database fault was injected by a helper; model and project execution were real.
- `retry-native-report.json`: two complete native scans, both source retries and folder install/removal checks passed without executing fixture tools, creating Bots or checking models. Screenshot inspection confirmed the not-listening label, successful provider diagnostics and measured PATH timing.

No new power-cut, multi-day, actual PID-reuse or exhaustive vendor-matrix run was performed. Previous Trae crash and three-vendor concurrency reports remain historical evidence for their tested revisions, not blanket acceptance of every scenario.

- `cross-codex-retry/report.json`: two independent native CustomBot instances dispatched real Codex to the same project. The second visibly waited; complete artifacts had the correct timestamp order and normal completion cleared shared holds. Real service liveness/session/task identity was checked, and an exited helper's orphan hold was explicitly recovered through the native UI.
- The first harness parsed JSON as soon as a file existed and hit the interval before writing finished (Unexpected end of JSON input). It was corrected to wait for complete JSON, then passed with new isolated profiles, lease database and unique task identifiers, without replaying old tasks. `cross-codex/report.json` preserves the failed harness attempt; it is not classified as a product bug or silently counted as passing.
- Test apps, servers and temporary scan/goal profiles were closed or removed. Registered server descendants did not remain (`remaining-processes.json` and `retry-remaining-processes.json` are both `[]`). Scripts, reports, screenshots, isolated cross-instance profiles and real artifacts remain for inspection. No Trae window was launched in this run.
