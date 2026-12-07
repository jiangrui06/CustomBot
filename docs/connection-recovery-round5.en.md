# Discovery, connection and recovery: round five

> Follow-up: real Trae process-tree termination during execution, recovery after restart and two subsequent calls passed on 2026-12-04; see [real crash recovery acceptance](trae-real-crash-20261204.en.md). The fixture limitations below describe round-five evidence at that time, not an outstanding unexecuted check.

2026-12-04; source 0.1.6. Existing workspace and changes preserved. No branch, commit or distribution package.

## Changes

1. Trae recovery enumerates pending original tasks, stores the canonical executable path and requires task selection across installations. Removed installations no longer hide recovery. Legacy records match only their original state directory; corrupt records remain intact with an error. Existing result matching and lock checks remain, without automatic unlock or replay.
2. Temporary verification startup has a 15-second deadline and request cancellation; model checks retain their 60-second limit. Late startup results are disposed, with at most two unsettled starts. Promise cancellation cannot force an uncooperative driver to exit: its slot remains occupied until settlement, and remote execution termination is not guaranteed.
3. Ordinary checks, staged path verification and auto-adaptation share one persistent verification record object. Historical failures are not presented as current authentication status.
4. Resetting the default CLI uses staged validation too: commit after success, retain the original on failure, and require an explicit choice for unverified saving.
5. Reopened settings retrieve valid undo operations from the server and hide expired ones. The ten-minute server-session scope, configuration match and single-use token remain; undo does not survive restart.
6. Discovery workers perform provider matching and file fingerprint collection. The main thread merges records. Settings changes during discovery require a rescan rather than publishing stale results. Existing scanners, drivers and Worker infrastructure are reused.

## Design and evidence

References: [Node AbortController](https://nodejs.org/api/globals.html#class-abortcontroller), [Worker](https://nodejs.org/api/worker_threads.html), consulted 2026-12-04. Existing Node 24 capabilities and project components; no new third-party code, dependency or license requirement. A Promise race only stops waiting, so startup capacity is retained and late instances are explicitly disposed.

161 regression tests across 15 files passed. After additional boundary cases, 45 tests across four files passed, including reruns; counts are not added as distinct cases. Logs: `.local/recovery-round5-regression.log`, `.local/recovery-round5-final-edges.log`. Build and locale logs: `.local/recovery-round5-build.log`, `.local/recovery-round5-build-server.log`, `.local/recovery-round5-i18n.log`.

Native desktop vendor evidence: `.local/recovery-round5-native-evidence/report.json`; rely on `completed: true` and individual outcomes. Hung drivers and multiple pending-installation records use isolated fixtures, not actual vendor crashes. No claims for unknown protocols, arbitrary new versions, power loss, long-term stability, successful multi-vendor concurrency or new Trae crash scenarios. The installed application is unchanged.

The native vendor flow completed successfully: real model replies validated the Codex 0.172.0 replacement and default-path reset; reopening settings retained access to undo and restored the original path. WorkBuddy 2.176.0 returned 422/signed_out without replacing the original settings, and failure history survived restart. The original credential hash was unchanged and its temporary copy removed.

Native Trae task selection across missing/multiple installations passed with fixtures (`trae-routing-report.json`, `fixture: true`); both locks remained unchanged and no task was dispatched or replayed. The built Worker's new status exchange also ran successfully; screenshots were inspected. Another 30 endpoint tests passed for shared ordinary-check history (`.local/recovery-round5-shared-check.log`). Frontend/backend builds and locale validation passed, with existing large-chunk/dependency-annotation warnings retained. Test windows and services on 9057/9058/9067/9068 were closed; evidence scripts and isolated data remain.
