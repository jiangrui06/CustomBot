# Connection validation and discovery recovery acceptance

Date: 2026-12-04. Source version 0.1.6. Source and development builds only; no installer or installed-app update.

## Changes and design

- Reuse `resolveCliSpawn` to track resolved entry files and nearby package.json metadata when a wrapper path remains unchanged. Discovery does not execute wrappers. Unresolved wrappers require revalidation. This is not a hash of all transitive dependencies or a promise of future version compatibility.
- Validate custom CLI changes with a real model reply in a temporary ProviderRegistry before committing. Failed validation retains the previous connection. An explicit “Save path only (unverified)” option remains separate. Recheck configuration, credentials, program metadata and active tasks before commit. Request cancellation stops waiting and disposes the temporary driver, without guaranteeing termination of remote vendor execution.
- A single-use undo token restores the prior CLI within ten minutes of the same server session. It does not validate that CLI or undo vendor tasks; restart or subsequent configuration changes invalidate it.
- Persist structured failure reasons across rescans and restart. Changed settings, records older than 24 hours and untrackable wrappers are distinguished from matching historical records. “Sign-in required” no longer assumes a previous sign-in.
- Reuse discovery and the existing Worker build pattern to move directory traversal and tool discovery into workers: at most two active workers, an 18-second deadline, cancellation on disconnect, capacity released after exit. Failure, timeout and cancellation never publish an empty successful inventory. Provider status keeps its existing separate timeout.

A synchronous filesystem deadline cannot preempt a blocked system call. Node Workers isolate existing logic with less maintenance than an additional service or scheduler. References: [Node Worker](https://nodejs.org/api/worker_threads.html), [Node fs](https://nodejs.org/api/fs.html), consulted 2026-12-04. Existing Node 24 and project components are reused, with no new third-party code, dependency or license requirement. Terminating a worker does not guarantee immediate exit of every read-only probe subprocess; existing probe timeouts still apply.

## Evidence and limits

Native desktop checks passed: real discovery; a real Codex 0.172.0 model reply before replacing the 0.171.0 path, followed by undo; WorkBuddy 2.176.0 returning 422/signed_out while retaining the prior configuration; explicit unverified saving; failure history surviving rescan and restart. Eight local health requests during scanning took 3–19 ms; this observation is not a performance guarantee.

Native scan cancellation retained the inventory and a subsequent scan succeeded. The built Worker also ran successfully; see `scan-report.json`. The first supplemental script incorrectly called fetch's ok property; `scan-attempt1.json` preserves that script error. The corrected rerun passed, and this was not a product failure. Locale validation passed. Test windows and services on 9057/9058 were closed.

139 tests across 11 related files passed. After adding concurrent-edit and disconnect cases, 28 tests across the connection/UI files passed, including reruns: 141 distinct related cases in total. Frontend/backend type checks and development builds passed. Existing dependency annotation and large-chunk warnings remain recorded. Logs: `.local/recovery-round4-regression.log`, `.local/recovery-round4-final-switch-tests.log`, `.local/recovery-round4-build.log`, `.local/recovery-round4-build-server.log`. Worker blocking simulations are not physical disk failure or power-loss tests.

Native desktop evidence: `.local/recovery-round4-native-evidence/report.json`; only `completed: true` means the listed flow completed. Tests use isolated data and Codex HOME, temporarily copying only authentication, not user sessions, projects or MCP settings. Cleanup removes the credential copy and checks the original hash. Versions and earlier evidence: [real vendor upgrade acceptance](real-vendor-upgrade-acceptance.en.md).

No additional claims about newer Trae versions, successful WorkBuddy model calls, successful multi-vendor concurrency, customer machines, physical power loss or long-term stability. Previous and new evidence remain distinct.
