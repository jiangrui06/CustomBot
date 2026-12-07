# Isolated Node runtime for Windows engines

2026-12-04: following a report of an old Node API error during DeepSeek installation, the Windows x64 desktop bundle includes Node 24.23.0 LTS and its official npm. They serve CustomBot-managed npm installations and Node CLIs in managed prefixes only. System PATH, registry, global npm prefixes and adjacent runtimes of external tools remain untouched. External CLIs retain their existing resolution. Strict engines checks remain enabled; tools requiring newer runtimes fail explicitly.

## Decision

Reviewed on 2026-12-04: [official Node release](https://nodejs.org/dist/v24.23.0/), [checksums](https://nodejs.org/dist/v24.23.0/SHASUMS256.txt), [npm scripts](https://github.com/nodejs/node/blob/main/deps/npm/docs/content/using-npm/scripts.md). Use the maintained Node 24 LTS Windows ZIP with pinned archive and binary SHA-256. Ship upstream Node and third-party LICENSE terms, npm Artistic-2.0 and dependency licenses. Inventory all staged files and recheck hashes during packaging.

Reuse the existing npm installer, managed prefix, Windows shim resolver, spawnCli/execCli and afterPack. No additional installer or version-manager framework. Global Node upgrades would affect unrelated projects; Electron is not a substitute for ordinary Node due to native ABI differences; first-use runtime downloads would introduce another network failure point. Costs: larger installers and ongoing LTS security updates and validation. Windows x64 only; other platforms retain their behavior.

## Validation limits

88 automated tests passed, 29 skipped. A real npm local fixture installed with no Node on the child PATH. Installation scripts, the CLI and its node subprocess used the isolated runtime, without changing parent PATH. Tests cover external adjacent runtimes, missing resources, unsupported-platform fallback and incompatible engines rejection. Actual DeepSeek installation, package and desktop outcomes are recorded under `.local/release-0.1.6/managed-*-report.json` and corresponding logs; an absent success report is not a pass.

Compatibility with every tool is not promised. Native build tools, network access, provider login and quotas remain separate requirements. This does not repair npm commands run independently in an external terminal.

## Observed results

- Follow-up diagnostics and DeepSeek regression: 71 passed, one skipped. These overlap the earlier suite and must not be added as distinct tests.
- Standalone real installation: DeepSeek Harness 0.2.2-rc.5 installed and answered `--version` (`managed-dsh-report.json`).
- Native desktop: the packaged renderer called the application's install endpoint, installed the project's pinned 0.2.2-rc.1, and returned HTTP 200, state=available, authenticated=false (`managed-native-report.json`). This is a native-app API flow, not a manual visual review or model invocation. Installed does not mean signed in or model-verified.
- The first package attempt was blocked by integrity checks because the packager filtered nested npm dependencies. afterPack now copies the complete payload and verifies hashes. A separate launch attempt ran before package copying finished; its failed log is retained as a test sequencing issue, not a product pass or failure.
