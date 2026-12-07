# Follow-up reliability improvements — 2026-12-03

[Later implementation and native acceptance update](full-optimization-20261203.en.md)

[简体中文](optimization-20261203.zh-CN.md) / [繁體中文](optimization-20261203.zh-TW.md)

Changes use the existing `D:\CustomBot` checkout, source version 0.1.5, baseline `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`. Existing edits were preserved. No branch, commit, installer, or installed-app update was made.

## Changes and decisions

1. Stopping the wait does not stop native Trae execution. All providers entering the project lease check its durable task record. Equal, parent and child directories remain blocked until the uncertain task is inspected and explicitly recovered. Corrupt or incomplete legacy records block conservatively; recovery does not delete unknown locks or replay work.
2. The existing Node SQLite transaction lock replaces the empty mutation lock file. OS locks release when the owner crashes. Existing `writeFileAtomic` writes active.json and recovery receipts; receipts precede release. Unknown legacy `state-mutation.lock` files produce an actionable error and remain preserved. The SQLite transaction serializes mutation; it is not a multi-file JSON transaction.
3. Knowledge joins the existing consistent database snapshots, covering documents, bindings, history, trash, memory archives and committed WAL changes. Existing encrypted export, staging, restore, safety copies and legacy sidecar compatibility are reused.
4. The existing coordinator orders overlapping folder waiters by arrival. Younger child requests cannot overtake an older parent waiter; cancellation removes its queue ticket.
5. History loads summaries first and fetches one revision on expansion. Small changes use the existing line diff; large changes show complete before/after contents. Names are displayed, guarded undo remains, and viewing never sends content to an assistant. The old full-history API remains compatible. No actors or origins are invented for legacy records.

Reviewed [Node.js filesystem documentation](https://nodejs.org/docs/latest-v24.x/api/fs.html) and [SQLite backup documentation](https://www.sqlite.org/backup.html) on 2026-12-03. Existing components are reused without new third-party code, dependencies, licensing obligations or another scheduler. Atomic replacement and process locks do not establish guarantees for every power-loss persistence scenario.

## Verification

- Native task guard/state/recovery: 4 files, 16 tests passed, including killing an actual lock-holder subprocess and acquiring again, and preserving unknown legacy locks.
- Backup: 3 files, 58 passed, 5 skipped under existing test conditions, including real SQLite WAL, encrypted export, staging and restore; `backup-tests.log`.
- Queue, knowledge store/API and history component: 6 files, 28 passed; `final-tests.log`. Batches overlap and must not be summed as unique tests.
- Frontend and backend TypeScript checks passed; `typecheck-server.log` and `typecheck-ui.log`.
- Vite development preview build passed, retaining dependency annotation and large-chunk warnings; `build.log`.
- `cancel-concurrency-report.json`: native CustomBot group chat dispatched a real delayed Trae write. After stopping that turn, another native group dispatched Codex. Codex remained waiting until the original exclusive file existed, its unique result matched, and recovery was explicitly confirmed in the native UI. Actual files and timestamps were checked. No web frontend substitution or manual prompt/result transfer.
- `backup-desktop/report.json`: production encrypted backup restored into a separate profile; the native desktop opened restored knowledge and successfully reverted restored history. Export/import used production APIs/modules; this does not claim every backup UI button was exercised.
- `history-desktop/report.json`: the current native Electron 0.1.5 build passed summary loading, expanded real additions/removals, persisted undo, full-page editing, graph collapsing, memory undo and idle recovery inspection, without messaging an assistant. Screenshots are retained. The harness closed its app/server and removed its temporary profile on exit.

Evidence: `.local/optimization-20261203`. Formal chats and project data were not used for write tests. Trae used the authorized `.local/trae-group-acceptance/project`. `cleanup.json` records closing only the idle test window with no draft.

## Limits

Folder leases are not a filesystem sandbox. General cross-service-instance exclusion for all providers remains unimplemented; this round's real provider combination is Trae/Codex. Physical power loss, multi-day operation and every provider combination were not tested. Earlier 30-minute and fault evidence is in the [separate report](fault-soak-20261203.en.md), not an all-scenarios guarantee. Aggregated task artifact/test evidence and dated, configuration-aware connection verification remain future improvements. Updating the development preview does not update the installed application.
