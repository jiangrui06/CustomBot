# Reliability implementation and acceptance — 2026-12-03

> Follow-up evidence covers a Trae process crash, service termination during execution and same-project Trae/Codex contention. See [fault and sustained-run acceptance](fault-soak-20261203.en.md) for the 30-minute observation status. Earlier stage results below remain historical.

Current record: [简体中文](reliability-20261203.zh-CN.md) / [繁體中文](reliability-20261203.zh-TW.md). Older dated reports remain historical evidence.

## Baseline and delivery

Work stayed in D:\CustomBot at baseline `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`; upstream D:\OpenMausBot was `868a4746d4a6875476501cde7114ab06ad2078d2`. Existing uncommitted/untracked files were preserved. No branch, commit, distribution package, or changes to production chat data.

Source and development Electron are **0.1.5**. The registered installation `E:\CustomBot\CustomBot.exe` is **0.1.2.0**; the old `release/win-unpacked` executable is **0.1.0.0**, not the current installation. About now exposes runtime source, page version and build time. The installed application was not updated.

## Changes

- Connections distinguish discovery, provider-reported login, successful model replies, and tool/development evidence. Generic ACP configuration does not prove login. Existing bots are revalidated; failure neither deletes nor duplicates them and directs users to provider settings.
- Trae reuses the existing window, global serialization and unique completion marker. Read-only inspection and explicit recovery confirmation reject active adapters, busy windows, old results and stale confirmations. Release requires a matching result or evidence that the original desktop process exited; a receipt is written before release. Recovery never redispatches. Stopping the wait does not stop native execution.
- Real acceptance exposed background short-reply probes competing for Trae's native lock. This adapter now disables background text capability; connection only configures it, and an explicit project task performs real validation. Ordinary ACP remains unchanged.
- Groups retain the coordinator, responsibility/waiting state, durable recovery and duplicate-return handling. Project leases now cover overlapping parent/child directories; cancellation and stale release cannot release a newer lease. Completion cards explain that a coordinator's completion report is not independent file/test verification. No additional scheduler or fabricated artifact evidence.
- Knowledge and memory retain full-page reading/editing, a collapsible 2D graph and the recycle bin. Shared history controls show source, owner and impact; library disabling affects document availability. Knowledge retains the latest 20 content edits with guarded undo. Memory undo checks content hashes to protect later edits. Reading a file never sends a bot message.

## Design

Reviewed on 2026-12-03: [ACP prompt turn](https://agentclientprotocol.com/protocol/v1/prompt-turn), [Playwright CDP](https://playwright.dev/docs/api/class-browsertype#browser-type-connect-over-cdp), [SQLite transactions](https://www.sqlite.org/lang_transaction.html). Reused ACP, TurnResources, KnowledgeStore and memory-journal; SQLite SAVEPOINT keeps content/history atomic. Existing playwright-core 1.65.1 is Apache-2.0. No new dependency or copied third-party adapter. CDP relies on Chromium and Trae UI, so support remains experimental. No separate scheduler, bus or memory framework was introduced. Short synchronous locks serialize state mutation; content/revision checks reject stale recovery.

## Verification

Node **24.20.0** was used. Default Node 22 does not satisfy >=24; its SQLite import failure was an environment prerequisite issue. Frontend/backend TypeScript, Vite build and changed-source oxlint passed. Stage tests covered connections, recovery, coordinator, leases, knowledge and memory: group stage 206, knowledge stage 51 and Electron preload 3 passed. Final combined regression passed all 329 tests across 24 files, recorded in `.local/reliability-20261203/final-tests.log`; overlapping stage counts must not be summed. This is not whole-repository or cross-platform acceptance.

| Native Electron flow | Evidence under `.local/reliability-20261203/` |
| --- | --- |
| Codex connection, real model revalidation and bot reuse | `connection/report.json` — passed |
| Two real Trae group rounds | `trae-final/report.json` — passed |
| Knowledge edit/save/undo, graph collapse, memory undo and read-only idle recovery check | `final-ui/report.json` and screenshots — passed |

Both Trae rounds were dispatched through CustomBot's native group UI, without manually pasting tasks into Trae or transferring replies. Authorized project: `.local/trae-group-acceptance/project`. Each executed `node --test domain.test.mjs cli.test.mjs`, with **21 pass / 0 fail** in actual logs `native-20261203-round1.log` and `native-20261203-round2.log`; summary: `native-20261203-round2.json`. Both used PID **20276**, CDP target **CF96433D9888DDA747BD05DB01DFC7D0**, and exactly one matching window. Automatic group markers were `NATIVE-20261203-ROUND1` and `NATIVE-20261203-ROUND2`; message IDs `18984cbc-aa84-4067-9f2c-6ece1630acfd` and `5aeacc4b-34b1-424b-87b1-3256e4bedf97`. Files and test output were checked independently of model claims.

The earlier background-probe lock conflict remains in `trae-static/latest-group.json`; both rounds passed after the fix. The acceptance parser initially understood TAP `# pass` but not Node's `ℹ pass`; fixing the parser resumed the already completed first round without repeating its work. An initial Vite page was blank, with no established product root cause; final acceptance used a supported source static-build Electron launch. Historical approval rejection was not bypassed.

## Limits and cleanup

- Trae remains experimental; success with this local version does not guarantee future UI versions, other systems or accounts. Native approval and workspace trust remain user decisions.
- Recovery has automated coverage for matching/stale results, busy/active tasks and repeated confirmation. The real UI exercised idle inspection; subsequent acceptance also covered stopping the wait and adapter-process failure during native execution, followed by result confirmation and recovery (below). A crash of Trae itself or operating-system power loss was not exercised. No promise to stop native execution or roll back external effects.
- Member failure, interruption, cancellation, restart, duplicate returns and directory contention have automated coverage, not all-provider live concurrency, power-loss or long-duration acceptance. Service leases cannot prevent unrelated external writers.
- A crash inside the short state-mutation critical section can conservatively block recovery; there is no blind lock-deletion control. Old memory journal entries without valid hashes may reject undo.
- No independent human visual sign-off. Native interaction scripts and agent screenshot inspection were performed. About source display has component/preload tests; native runtime source was observed.

Isolated profiles were used. Useful evidence and reproduction scripts remain. Test Electron/server processes ended; the dedicated Trae window was closed only after completion and an empty draft check, recorded in `cleanup.json`.

## Follow-up: real cancellation, adapter failure and restart

Performed on 2026-12-03, 16:45–16:52 Beijing time. Recovery preflight passed all 10 tests across 3 files (`recovery-preflight.log`). No additional product code, package or installation change in this follow-up.

Evidence: `.local/reliability-20261203/trae-recovery-live/`, including `report.json`, `restart-report.json` and `cleanup.json`. Both tasks were dispatched from native CustomBot group UI without manually pasting into Trae.

1. **Stop waiting:** Clicking the native Stop turn control changed the lease from dispatched to uncertain. Premature recovery returned HTTP 409. Trae continued the original command, waited 45 seconds, and exclusively created `RECOVERY-CANCEL-1796287622943.json`. After matching task `da4a624a-9c01-4017-9515-9b1625e1c38a` and checking the artifact, the native settings checkbox and confirmation released the lease.
2. **Adapter failure:** After the second dispatch, only test adapter PID 4000 was terminated; Trae remained running. The dispatched lease persisted and premature recovery was rejected. Trae created `RECOVERY-CRASH-1796287723868.json`; task `9f75e6d1-cdfd-492c-ab58-38f45e6294a4` matched, and the same native UI confirmed recovery.
3. **No replay after restart:** The test server and Electron were stopped and restarted with the same isolated profile. Over 30 seconds, both original task messages remained, working=false and busyBotId=null, no new active.json appeared, and both artifacts remained unchanged.

Both rounds used Trae PID 38652 and target `C8240721A0B1E5A4ADF42A169070935F`. Files used `flag:'wx'` to prohibit overwrite; contents matched before/after recovery, and both receipts recorded matched-result. Cancelled group turns were not rewritten as successful, and recovery did not automatically post completion messages back to the group; original answers remain in the recovery panel and receipts. The second screenshot timed out after functional assertions passed; this is retained separately as captureError, without replaying the task. Restart screenshot succeeded.

This covers stopping the wait, adapter-process failure and **normal restart after completed recovery**. It does not cover whole-service failure during execution, a crash of Trae itself, power loss, long-duration stability, live multi-provider concurrency or other platforms.
