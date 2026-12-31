# CustomBot 0.1.6 · Windows x64

> Historical build record. For the source changes, public download and upgrade checks, see [Windows version history](verification/custombot-phase-5-2026-12-27.en.md).

This release includes recent connection diagnostics, discovery, group-task recovery and file-ownership fixes. The installer is built from the current local source. This run does not commit or synchronize source; GitHub-generated source archives are not proof of reproducible source for this binary.

## Changes

- Windows x64 includes an isolated Node 24.23.0 LTS/npm for managed engine installation and launch, without changing system Node or PATH. External tools retain their environments; see `managed-node-runtime.en.md`. Compatibility diagnostics inspect the runtime actually used by the engine.
- Report discovery results per source and retry tools or local services separately, preventing stale scans from replacing newer results.
- npm installation now enforces declared Node.js/npm requirements and disables force overrides. Incompatible environments stop before lifecycle scripts, retaining version details and guidance to update the runtime and check executable paths. This depends on correct engines declarations and cannot detect every undeclared runtime dependency.
- Distinguish discovery, login, model verification and actual execution evidence, including verification age and configuration changes.
- Improve project ownership, database-busy waits, recovery and live evidence updates. Treat unknown process identity conservatively and avoid blind replay.
- Trae Personal remains experimental. Uncertain tasks retain ownership with an explicit recovery path; stopping a wait does not stop native execution.

## Packaging validation

- Desktop unit tests: 2,286 passed, 44 skipped, zero failures.
- Installer and registry regression: 45 passed, 10 skipped. Real npm with isolated local packages rejected incompatible engines without executing the install script, and installed a compatible package successfully. Environment settings force=true and engine-strict=false could not override the installation arguments. This used the current Node runtime with an incompatible version requirement; the reporting user's computer and full DeepSeek installation were not reproduced.
- Frontend, server, bundled components and Windows desktop-control components built successfully.
- The packaged native desktop app started with isolated data; main-process and renderer versions both reported 0.1.6, and the update check completed normally.
- The bundled server passed proxy-entry, MCP, backup, trust-gate and desktop-entry checks outside the source tree.
- Installer file version is 0.1.6. Update metadata matches its version, filename, size and SHA-512; the differential-update blockmap was generated. SHA-256 is recorded in the adjacent `SHA256SUMS.txt`.
- The installation wizard and in-place upgrade were not exercised; the existing installation was not replaced.

See `crash-concurrency-20261203.en.md` and `review-fixes-20261203.en.md` for recent real Trae crash recovery, three-provider concurrency and group-flow evidence. Those results apply to their source revisions; this packaging run did not repeat every scenario. Full-machine power loss, multi-day operation, real OS PID reuse and an exhaustive provider matrix remain unverified.

The installer is unsigned. Packaging logs and validation evidence are retained under `.local/release-0.1.6/`.
