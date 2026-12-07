# Discovery, verification, group evidence and cross-instance exclusion — 2026-12-03

[Follow-up: Trae crash recovery and three-vendor real concurrency](crash-concurrency-20261203.en.md)

[简体中文](full-optimization-20261203.zh-CN.md) / [繁體中文](full-optimization-20261203.zh-TW.md)

This updates earlier follow-up items from the same date. Existing `D:\CustomBot`, baseline `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`, source/development Electron 0.1.5. Prior edits preserved; no branch, commit, distribution package or installed-app update.

## Implementation

- Diagnostics identify Windows records, desktop runtimes, command search paths, local services and provider status. Partial failure preserves other discoveries; provider status has an 8-second deadline. Rescan, folder selection and manual addition remain available. No credentials or raw exceptions are exposed.
- Same-name installations are grouped while retaining independent paths, sources, linked providers and selection; no automatic configuration merging or installation replacement.
- Actual model checks retain time, model, outcome and configuration/executable-metadata fingerprint. Changed configuration/programs invalidate history; age over 24 hours expires it; a later failure replaces the same model's previous success. Model selection clears the current success marker. History is not current authentication, tool or development validation. External CLI account switching cannot be fully detected by this fingerprint.
- Group cards use exact turn IDs for members, responsible/waiting members, registered attachments and tool outcomes. Adjacent turns and model claims are excluded, duplicate messages removed, recent entries capped at 20 and output excerpts at 2,000 characters, with original-message navigation. Attachment registration is not disk verification.
- Existing TurnResources uses cross-service SQLite arbitration for equal/ancestor/descendant project folders within the same user's lease directory; independent folders can run concurrently. Matching provider terminal events permit automatic release; other releases retain uncertain records. Process exit never expires a hold or replays work. Native recovery requires explicit confirmation that the original tool stopped and files/side effects were reviewed; receipt and release are transactional. Existing Trae unresolved-task protection remains.

Reviewed [SQLite locking and concurrency](https://www.sqlite.org/lockingv3.html) on 2026-12-03. Existing SQLite, atomic writing and coordinator are reused, with no third-party code/dependencies. Automatic timeout unlock was rejected because server exit does not establish native tool termination. Existing connection-health concerns app/MCP connectivity rather than model/configuration versions; the added metadata does not replace provider state.

## Verification

14 files, 132 combined tests passed; frontend/backend TypeScript and development build passed, retaining chunk-size/dependency-annotation warnings. Evidence root: `.local/full-optimization-20261203`.

- `native-report.json`: two native read-only scans, diagnostics and grouping; no model call, fake program execution or Bot creation.
- `verification-native-report.json`: explicit native real Codex `gpt-5.6-sol` check; rescan retained dated model history.
- `goal-native-report.json`: real native group goal, correct JSON, one passing Node test/zero failures, exact-turn tool and attachment evidence. Existing `.log` restrictions rejected direct attachment; the model delivered equivalent text and an archive containing the original log. Failure evidence remains; attachment rules were not changed.
- `cross-desktop/report.json`: two independent native instances ran real Trae/Codex against one project. The second waited, actual file times confirmed ordering, normal completion cleared holds. Native explicit recovery also handled a committed hold from an exited helper process; that helper ran no model or native tool.

Tests use separate files/subfolders under the authorized `.local/trae-group-acceptance/project` and isolated profiles. Useful evidence remains; test apps/servers are closed. `cleanup.json` records closing the idle, draft-free Trae test window.

## Environment and limits

Actual host: Windows 11 Enterprise `10.0.26200`, 64-bit, not every enterprise policy. Installation layouts/special paths use isolated filesystems; some permission/service failures are injected. Other Windows versions, restricted accounts/group policies, network drives, multi-day operation, physical power loss and all provider combinations are untested. Older clients and external programs do not follow this lease protocol; different user accounts do not share the default directory. Full access permits writes outside the declared project, so this is not a filesystem sandbox. Cross-instance global queue fairness is not guaranteed; existing single-instance fairness remains. Prior 30-minute observation is historical, not a long-term guarantee for new code. Coordinator completion, tool success, model verification and independent requirement acceptance are distinct.

## Same-day additional acceptance

- `cross-codex-desktop/report.json`: two independent native CustomBot instances dispatched real Codex into the same project. The second entered the new shared-project wait; actual file timestamps were ordered and normal completion cleared shared holds. This separately verifies new cross-service exclusion without relying on Trae protection. Both apps and servers were closed.
- Separate local-tool and local-service retries preserve the other category. Service retry skips installation discovery and provider status; tool retry skips local model HTTP probes. Request failure preserves existing rows. Windows records, desktop discovery and PATH share the tool retry because they form one discovery flow.
- Additional regression `retry-tests.log`: 35 tests across 3 files passed, including 3 new tests. These overlap the earlier 132 tests and must not be added as distinct totals. Frontend/backend TypeScript passed again.
- `retry-native-report.json`: two complete native scans and both source retries passed, preserving installation results with correctly scoped diagnostics. No fixture executable, model verification or Bot creation occurred. Test apps, services and temporary profile were cleaned; useful reports/screenshots were retained. Final development build passed (`retry-build.log`).
