# Trae native conversation isolation: fix and real acceptance

See [restart and cancellation recovery acceptance](trae-context-restart-20261204.en.md) for subsequent real tests and the sidebar target-selection correction.

2026-12-04. CustomBot source/development build 0.1.6, Windows Trae CN 3.4.28, Node 24.20.0. Baseline commit `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`; existing dirty work preserved. No branch, commit, packaging or installed-app update.

## Cause and fix

The old adapter reused a project window, but ACP `session/new` only stored its directory. It neither created nor bound a native Trae conversation. Live DOM inspection showed requests from different CustomBot groups accumulated in native conversation `6b116863391ee2ea67376d1a`. Unique completion markers prevented stale reply matching, but could not prevent historical context reaching the model.

The fix reuses existing windows, ACP, leases and recovery, binding each ACP conversation to a native task ID. First requests create a blank native task; follow-ups select only that task. The adapter checks identity before dispatch, binds the new ID after sending, and checks identity while waiting. Unknown controls, missing targets, ambiguous editors, drafts and running work reject dispatch. Post-dispatch uncertainty still retains the task hold; no blind lock deletion or replay.

The isolation unit is the **CustomBot/ACP conversation**. Legitimate follow-ups retain their own context; independent groups no longer share history simply because they use the same project window. A new ACP session after restart creates a new native task rather than guessing ownership. A target absent from the native list fails safely; automatic lookup of arbitrary historical tasks in virtualized lists is not implemented.

Changed: `server/trae-desktop-launch.ts`, `server/trae-desktop-conversation.ts`; regression tests: `server/trae-desktop-conversation.test.ts`. This repairs binding in the existing adapter, without a new framework or private vendor API.

## Automation and real acceptance

Conversation, task-state and recovery tests ran first: **3 files, 16 passed**. `tsc -p tsconfig.server.json` passed.

A fresh isolated CustomBot profile submitted **four real Trae turns, A→B→A→B**, through native Electron group composers. The project remained under the authorized `.local/trae-group-acceptance/project/PARALLEL-1796302816219/trae`. A received a random canary, with file/memory persistence prohibited. B was asked whether its current context knew another conversation's canary. No tasks or results were manually pasted into/from Trae.

| Turn | Native conversation ID | Result |
| --- | --- | --- |
| A1 | `6b125bc7451b38762cf91b0f` | Returned its random canary |
| B1 | `6b125bd3451b38762cf91b16` | UNKNOWN; chat body excluded A's canary |
| A2 | Same as A1 | Recalled A's canary; body excluded B's task marker |
| B2 | Same as B1 | UNKNOWN; still excluded A's canary |

All four replies returned automatically with distinct CustomBot turn IDs. Trae PID **17444** and window target **93B3DB00E656CCB030128D848EB4FBD8** remained unchanged. Additional real-window checks passed: preserve a draft and refuse switching, refuse a missing bound session, and avoid switching after cancellation.

## Evidence and limits

Evidence directory `.local/trae-context-20261204/`: `report.json`, `native-guards.json`, `verification.json`, `native-context-b.png`, `server.log`. Automation/type-check logs: `.local/trae-context-preflight.log`, `.local/trae-context-typecheck.log`. Harness: `.local/trae-context-20261204.mjs`; independent verification: `.local/verify-trae-context-20261204.mjs`. Independent assertions check canaries, IDs, four completion events, window reuse and guards, and record source/evidence SHA-256 hashes.

Initial issues are preserved: New Task, Marketplace and My Sites shared a style class, causing two safe pre-dispatch refusals before exact visible-label matching was added. A third assertion incorrectly treated sidebar titles as chat content; its scope was corrected and all turns rerun. After the final four turns passed, Playwright screenshot capture timed out. The same isolated CustomBot profile was reopened and captured through Electron capturePage without replaying model tasks. `capture-timeout-report.json` preserves the original error; the final report retains captureWarning.

Test windows, Trae and services were closed; ports 9087/9088 had no listeners and no active.json remained. Temporary authentication was removed and the original hash was unchanged. Useful isolated evidence was retained; only temporary inspection scripts created in this run were cleaned up.

This verifies conversation isolation and legitimate follow-ups on this machine/version. Shared project files and vendor-wide rules or memory are not a security sandbox. Other versions, languages and all historical-window combinations are not proven compatible. Already contaminated CustomBot history is not automatically deleted; starting an independent conversation after the fix avoids carrying that old history forward.
