# Root fixes for discovery and desktop adaptation

See [real vendor version switching and recovery acceptance](real-vendor-upgrade-acceptance.en.md): Codex 0.171.0 to 0.172.0 and missing-old-path recovery passed real model checks. WorkBuddy isolated login-failure classification was fixed and retested in the native desktop.

## Third round: acceptance of five audit findings (2026-12-04)

- Desktop and CLI classification share one bounded inventory, preventing differing depths from misclassifying a nested Claude GUI as a CLI. GUI-only installations are distinguished by path, including when the vendor also has a CLI.
- Startup, path/permission, authentication, credits, rate-limit and timeout failures receive separate guidance. Unknown errors retain their diagnosis instead of always suggesting sign-in.
- Missing configured connections remain visible as disabled repair items. Existing provider settings update the launch command; there is no automatic migration or task replay.
- Component results for an already scanned installation are reused. Entry/time budgets and narrower retries are tested. Cancelled UI requests ignore late results, and the backend does not replace displayed candidates. Cancellation does not guarantee immediate interruption of synchronous filesystem calls. Slow disks, antivirus interference and hardware faults remain untested.

All 124 automated tests across 10 files passed. Log: `.local/discovery-round3-tests.log`. The full build passed: `.local/discovery-round3-build.log`. Native Electron passed 16 flow checks: `.local/discovery-round3-evidence/native-report.json`. Two scans of 2,200 files correctly reported partial results; narrowing the directory found the CLI. Local UI request timings were 92 ms and 98 ms for this sample only.

Recovery opened the missing connection's provider settings in the native UI, changed and saved its command, then used the actual backend check API with an isolated simulated ACP engine. The check passed and original Bot/provider IDs were retained. A non-ACP program exiting normally was rejected with startup/protocol guidance. No additional real vendor model calls or whole-machine power-loss tests were performed.

Test windows and services on 9047/9048 exited. Tool approval rejected recursive cleanup of three failed-attempt directories with `blocked by policy`; no bypass was attempted. Temporary directories and failure reports remain. No packaging, installed-app update, commits or branches were created.

## Second isolated regression round (2026-12-04)

New tests first reproduced four failures: relocated Kimi CLIs were not reused by desktop adaptation, standalone nested Trae CLIs were missed, incomplete scan status was overwritten by success, and only one WorkBuddy installation was listed. Desktop and CLI adaptation now share candidate results. Multiple WorkBuddy installations and Trae CLIs are listed independently. Multiple existing Kimi CLIs remain available for selection without proposing another runtime installation. Desktop traversal depth limits are also reported as incomplete.

All 109 tests across 9 files passed, as did backend TypeScript checking. Isolated native Electron acceptance passed 11 flow checks; evidence is in `.local/discovery-followup-evidence/native-report.json`, with the harness at `.local/discovery-followup-native.mjs`. The folder picker returns fixed isolated directories; UI, discovery, configuration and verification use the actual app and backend. An ordinary CLI fixture actually started and exited with code 0 but did not implement ACP. Verification from the native UI returned 422 and saved neither a connection nor a Bot. This verifies the incompatible-protocol failure path, not a real vendor model call. Actual local WorkBuddy and Trae installations were still discovered. Test windows and services exited; evidence was retained. No packaging or installed-app update was performed.

2026-12-04. The goal is resilience to layout changes in existing tools, not more absolute paths or treating arbitrary executables as callable agents.

## Decision

Reuse the existing driver registry, Windows process/registry/shortcut/PATH inventory, ACP verification, desktop adapters and recovery flow. Add a shared read-only component walker without another driver framework or dependency. Folder selection performs one bounded pass shared by existing CLI drivers, including versioned and portable layouts. WorkBuddy and DeepSeek desktop components reuse this mechanism. Known standard paths take priority; a relocated component is selected only when unique. Ambiguous relocated copies are not guessed.

Defaults: at most 2,048 entries, six levels and 200 ms. Do not follow symlinks/junctions, traverse dependency caches or user-data directories, or execute discovered files. Limits and read failures produce partial results. ASAR presence is distinct from a missing callable component; an EXE/DLL-only root does not establish absence of an interface.

Reviewed 2026-12-04: [Electron ASAR](https://github.com/electron/electron/blob/main/docs/tutorial/asar-archives.md), [ACP initialization](https://github.com/agentclientprotocol/agent-client-protocol/blob/main/docs/protocol/v1/overview.mdx). Reuse layering and capability-negotiation principles only; no third-party code or protocol-version change. Existing adapters perform actual validation. Filename discovery does not prove protocol, login, model or development capability.

## Behavior

- Trae without CLI offers explicit experimental personal-desktop setup and existing task recovery. Configuration does not send a task. New Trae CN versions still require real-task validation.
- WorkBuddy shows checked locations and packed, partial or ambiguous results, without recommending key deletion or blind reinstallation.
- Distinguish configured connections from other installations, without claiming invocation success.
- Return 409 when an existing desktop connection points to another installation, preserving configuration instead of reporting the old connection as newly connected.
- Rescanning closes expanded settings from the previous installation.

## Validation and limits

The full development build passed. After the final backend boundary fix, type checking and the isolated native desktop flow passed again. An incomplete inventory cannot establish that a relocated component is unique. The installed WorkBuddy ran `--version` through the existing launcher with isolated HOME/USERPROFILE, returning `2.176.0` with exit code 0. Evidence: `.local/discovery-feedback/workbuddy-version.json`. This proves local component startup, not model invocation or compatibility on the reporting user's machine.

95 combined regression tests passed, covering relocated paths, Unicode/spaces, known component layouts, portable CLIs, ambiguity, ASAR, traversal limits, junction escapes, read-only scans, connection conflicts, setup entry points and status wording. Isolated native-desktop evidence is stored in `.local/discovery-feedback/native-report.json`. The folder picker is fixed to isolated fixtures; discovery and configuration use the actual backend. Fixtures do not prove vendor-version compatibility or successful model calls.

No promise to detect all future software. Unknown programs, renamed unknown entries, unsupported protocols and ASAR-only components still require explicit adaptation or validation. No disk-wide search, unknown-program extraction, secret reads or automatic Bot creation. Changes currently affect source and development output, not installed applications or distribution packages.
