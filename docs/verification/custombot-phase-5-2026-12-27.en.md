# CustomBot phase 5 · Windows versions and verification

2026-12-27 · Baseline `75182d8` plus local changes · [简体中文](custombot-phase-5-2026-12-27.zh-CN.md) · [繁體中文](custombot-phase-5-2026-12-27.zh-TW.md)

## Delivery history

| Version | Status | Evidence |
| --- | --- | --- |
| [0.1.5 for Windows x64](https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5) | Public download | The release notes document in-app updates. This run used the service extracted from the installer to exercise assistant creation, chat, knowledge bindings, connections and encrypted backups. Tag `09ab614` contains documentation and licensing only and cannot establish the build commit. |
| [Historical 0.1.6](../release-0.1.6.en.md) | Local build record | Covers managed Node, connection diagnostics, recovery and directory ownership. Its source revision and complete inputs are unproven. The record provides no delivery evidence for this work. |
| Current 0.1.6 source | Unpublished | Includes current workspace fixes and the checks below. No installer or ZIP was produced. No setup wizard, in-place installer run or remote publication was performed. |

At verification, `CustomBot-0.1.5-setup.exe` was 277,116,998 bytes with SHA-256 `1987f7170705ec79aa182009e176d251a0a9a4a56cf4387ba5eb463b97e5c72d`. The [version registry](../../scripts/windows-releases.json) pins all three public files.

## 15 · Pre-merge checks

The [Windows workflow](../../.github/workflows/custombot-quality.yml) handles pull requests, merge queues, pushes to main and manual runs. The fast pre-push hook remains unchanged. With the locked dependencies installed, run these commands on Windows using Node 24.

```text
node scripts/custombot-quality.mjs
node --test scripts/windows-release.node-test.mjs
```

Service tests run serially. The gate requires specific cases in each file to pass. A missing or skipped required test, abnormal exit or broken report fails the job. GitHub shows failing steps in its summary and retains the JSON reports and summary for 14 days. The integrated run recorded **92 passes across 11 test files with 44 unrelated cases outside the filter, plus six passing release checks**. Intentional regressions in takeover, review parsing, permanent deletion and stale response handling all triggered assertions in isolated copies. The first takeover cold-start timeout was excluded. A separate run then triggered the expected status assertion. All injected changes were restored before the successful run. Only local Windows execution was tested. No remote workflow or protection setting was changed. Enforcing a merge block requires `CustomBot Windows regressions` as a required status check in the repository rules.

The first integrated run hit the room Stop test’s 45-second overall deadline. It now uses the existing Windows host allowance while preserving every step’s original deadline and the 11-second window for late messages.

## 16 · Release and upgrade

- When explicitly packaging in the future, `pnpm package:win` uses a new output directory and compares the commit, Git tree, local changes digest, lockfile and tools before and after building. Clean candidates go to `release/windows-<version>` with overwrite protection. Dirty builds get a separate `release/local-…` directory and cannot pass candidate verification. Records include `release-receipt.json` and `SHA256SUMS.txt`. Local records provide traceability without signature authentication.
- On Windows, `node scripts/windows-release.mjs verify <directory> [version]` defaults to the checkout version. It checks installer product version, name, size, SHA-512, `latest.yml` and the differential update file. New candidates must match their source and receipt. Public versions must match all three registered SHA-256 values. After publishing, register those digests, retain the original build receipt and avoid reusing a registered version. Verification passed for 0.1.5 and rejected the same files as 0.1.6.
- To repeat the upgrade check, use `node scripts/verify-custombot-upgrade.mjs --old-server <verified-0.1.5-resources/server> --desktop-web <preview-directory> --screenshots <new-screenshot-directory>`. Omit the last two options for service-only checks. The script checks the old server entry digest and generates and restores data in private temporary directories. The preview directory holds Vite test pages.
- After the official 0.1.5 service created test data, current source loaded the same assistant, conversation, knowledge, binding and connection. Separate empty instances restored the two encrypted backup versions. A wrong password left each instance empty. Correct credentials allowed restore and restart. In-place migration kept the connection. Portable backups omitted connection credentials, so restored instances used their own test accounts. All three Electron 43.7.9 runs continued the conversation and opened the source document. Four exchanges including the initial one reached the test endpoint. Backup regression tests recorded 126 passes and five platform skips for Windows filename, case sensitivity or database log behavior.
- Actual app, HTTP and SQLite operations used isolated test CLIs and a local model endpoint. No live provider account or billing was involved. Data migration and recovery were exercised. Windows install scope, registry and updater replacement remain untested.

## 20 · Project directory ownership

The [project turn module](../../server/host/project-turns.ts) handles claims, dispatch, completion, failure, release and restart reconciliation. A proven non-start allows cleanup. Stop and resource conditions still govern takeover. Incomplete evidence after dispatch keeps the directory protected. A browser claim now preserves the original owner object so the terminal event reaches it. A SQLite comparison showed one uncertain hold before and zero after, allowing a new claim. Seven service cases passed before and after the change, covering non-start, running, completion, cancellation, restart and unknown results. Sixty distinct unit tests passed with some overlap with pre-merge checks.

## Design references

Reviewed upstream CI, release scripts and the repository's host conventions on 2026-12-27. The changes reuse maintained [GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows), [Vitest reporting](https://vitest.dev/guide/reporters), electron-builder, [Playwright Electron](https://playwright.dev/docs/api/class-electron), [Node events](https://nodejs.org/api/events.html) and [SQLite transactions](https://www.sqlite.org/lang_transaction.html). Existing components preserve the protocol and quick checks without importing upstream cross-platform publishing, a parallel lock manager or another backup format. Workflow actions are pinned to commits under the MIT license. No new runtime dependency or copied external implementation was added. [SLSA build provenance](https://slsa.dev/spec/v1.2/build-provenance) and [GitHub immutable releases](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases) informed the distinction between local records and published evidence. Remote attestation was not enabled. Keep required test names, action versions and public digests current.
