# Real multi-vendor concurrency, file contention and recovery acceptance

2026-12-04. CustomBot source/development build 0.1.6 on Windows; Trae CN 3.4.28, Codex CLI 0.172.0 (gpt-6-astra), WorkBuddy bundled CLI 2.176.0. No product source changes, packaging or installed-app update in this run.

## Isolation and method

A fresh CustomBot profile used projects under the authorized `.local/trae-group-acceptance/project/PARALLEL-1796302816219/`. All tasks were submitted through native CustomBot Electron group composers. APIs only configured isolated fixtures and read state; tasks/results were not manually pasted into/from Trae. File prefix: `MV-1796364311827`. Only Codex authentication was temporarily copied into an isolated home, then removed; the original file hash remained unchanged. WorkBuddy used an unsigned-in isolated home specifically for real authentication failure testing.

Vendors executed local Node scripts that exclusively created started/done files. External barriers controlled timing, not mutual exclusion. The shared counter performed a delayed read-modify-write without a file lock; exclusion depended on existing product project leases and the unresolved Trae task guard.

## Results

| Scenario | Observed evidence | Result |
| --- | --- | --- |
| Real concurrency across distinct projects | Trae command PID 29248 and Codex command PID 40152 were alive simultaneously with two project leases; both automatically replied after barrier release | Passed |
| Same project/file contention | Concurrent requests, Codex waiting, then starting only after Trae settled; counter 0→1→2 without a lost update | Passed |
| Cancellation and recovery | Stopping the group turn left the native Trae command alive and its task uncertain. Codex remained blocked even after file completion, until matched-result inspection and explicit confirmation in native settings; counter 2→3→4 | Passed |
| Member failure and continuation | Real WorkBuddy returned `Authentication required (session/new)` without creating started/done files. Explicitly selecting Codex in the same group continued successfully, counter 4→5, without replaying failed work | Passed |

Cancelled task ID: `a9368c1e-07e1-4749-b34f-73eac80a2b7a`. Recovery used native settings, not manual lock deletion. Native task occupancy and project leases were empty at completion.

Automation ran first: `project-lease-store`, `desktop-project-guard`, `group-exec`, `group-tasks`, `trae-desktop-state`, `trae-desktop-recovery`: **30 passed / 4 skipped**. The four skipped POSIX tests do not apply to Windows. An existing exit-listener `MaxListenersExceededWarning` appeared; its root cause was not investigated here. Independent post-run assertions verified file order, counter values, absence of failed-task files, recovery timing and SHA-256 hashes.

## Evidence, cleanup and limits

Evidence: `.local/multi-vendor-20261204/report.json`, `artifact-verification.json`, `server.log`, `native-member-recovery.png`; preflight log `.local/multi-vendor-20261204-preflight.log`. Harness: `.local/multi-vendor-20261204.mjs`; independent verification: `.local/verify-multi-vendor-20261204.mjs`.

Test Electron, services and the owned Trae process were closed. Ports 9087/9088 had no listeners; no Trae process or active.json remained. Temporary authentication was removed. Useful isolated data, logs and artifacts were retained.

Trae's first reply included an unrelated prior skill topic. No corresponding modification evidence was observed; reply text is not execution evidence. A subsequent root-cause fix and native A→B→A→B acceptance are documented in [conversation isolation](trae-context-isolation-20261204.en.md). This report preserves the original concurrency findings.

This proves **successful Trae + Codex concurrency** and **real WorkBuddy failure recovery**, not successful authenticated concurrency across all three vendors. Continuation was explicitly requested, not automatic failover. Cancellation does not stop native execution. All vendors/versions, network loss, power loss and long-term stability remain outside this run. See the separate [real Trae process crash recovery acceptance](trae-real-crash-20261204.en.md).
