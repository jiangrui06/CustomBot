# Real vendor version switching and recovery acceptance

Date: 2026-12-04. Windows source-development desktop only; no packaging or installed CustomBot update. The previous 124-test automated baseline was retained. The authentication classification fix received 47 relevant regression tests and backend type checking. These vendor calls used real software, not simulated engines.

## Codex: passed

Official @openai/codex@0.171.0 from registry.npmjs.org was installed under `.local/real-upgrade-vendors/v171` and compared with the actual installed 0.172.0. Package provenance/integrity and both executable SHA-256 hashes are retained. No vendor auto-updater or production-installation replacement was performed; this tests real version switching and application recovery after an old path disappears.

1. Isolated native CustomBot Electron discovered configured 0.171.0 and initiated a real model check from the UI: HTTP 201, verified=true.
2. Native provider settings switched that connection to 0.172.0. Verification returned HTTP 200, verified=true, existing=true, retaining Bot and connection IDs.
3. Only the isolated old executable was temporarily moved away. Scanning retained the original connection as path-missing. Native settings repaired it to the new version; a third real model check passed with the same Bot.

All checks used an isolated Codex home with only a copy of the authorized account auth.json, without user projects, sessions, MCPs or custom configuration. gpt-6-astra was configured. Real response checks do not prove development/tool capability. The credential copy was removed, the original credential hash remained unchanged, and the isolated old executable was restored.

## WorkBuddy: discovery/recovery passed; successful model invocation blocked by login

Actual desktop version: 37.10.3-43; CLI: 2.176.0. Native settings repaired the missing connection to the installed runtime, and its version command succeeded. The empty isolated home was unsigned-in. A real ACP call returned Authentication required, not a successful model check.

This exposed a missing authentication-error classification. Authentication required, authentication_required and auth_required are now recognized and regression-tested. Native desktop revalidation returned HTTP 422 with reason=signed_out, showed sign-in guidance and created no Bot. No production WorkBuddy chat database or login state was copied.

## Evidence and limits

Evidence: `.local/real-vendor-upgrade-evidence/`.

- `report.json`: both real-version model checks. The initial WorkBuddy recorder incorrectly called the fetch status property; its script error is retained, so the entire initial run is not claimed successful.
- `recovery-report.json`: missing old path, native repair, third real model check and credential cleanup.
- `workbuddy-auth-report.json`: corrected real-vendor login failure classification and native UI retest.
- `package-provenance.json`, `workbuddy-version.json`: provenance, versions and hashes.
- `.local/real-vendor-auth-regression.log`, `.local/real-vendor-typecheck.log`: automation and type checking.

Not tested: vendor automatic updaters, two real WorkBuddy versions, successful WorkBuddy model calls after isolated sign-in, Trae cross-version upgrades, slow disks or antivirus interference. Test services/windows exited; reproducible software copies and sanitized results remain. No commits, branches or application packages were created.
