# Local AI application import repair

Date: 2026-11-27. Scope: skill/MCP discovery, import, and scan details. No installer generated.

## Cause and decision

The local `.codex` directory is a junction to `E:\Codex\.codex`. Discovery previously trusted only the user home and missed relocated skills. The source preview also runs a standalone server without the desktop-parent marker, causing the import API to return 403. Skipping a detection failure could then display an empty result.

Reuse the existing setup importer, skill validation/copying, MCP parsers, and desktop folder picker. Trust resolved declared application roots and explicitly selected roots while retaining restrictions on escaping child links and sensitive files. No new dependencies or third-party code/license changes.

References consulted on 2026-11-27: Agent Skills specification <https://github.com/agentskills/agentskills>; Codex configuration <https://learn.chatgpt.com/docs/config-file/config-advanced>. These inform directory and skill-format conventions only. Existing components fit the architecture and minimize maintenance; no additional scanning library was introduced.

## Behavior

- Show scanned locations, resolved junction paths, ready/imported entries, and skip reasons, including missing directories.
- Enter a directory or use the desktop picker. Skill collections contain child folders with `SKILL.md`; application directories use the selected source's existing format. Up to 12 selections, retained for the current page session only.
- Rescan after importing. Do not duplicate identical content; report same-name conflicts. Imported MCP servers remain disabled.
- Preserve scan errors and retry, with a 30-second request timeout instead of an apparent empty result.
- Preserve the existing 500-folder limit per skill root and report when it is reached.
- Source previews explicitly opt in with `OMB_LOCAL_SETUP_IMPORT=1`, effective only when running source files. Local owner loopback authorization still applies; remote clients, service identities, cloud and hosted workspaces remain excluded. The current `.local/Start-Preview.ps1` sets this flag; an old running server needs a restart.

## Verification

Targeted automation: 56 passed, 1 platform-dependent skip. Coverage includes junctions, escaping links, selected roots, rescan, conflicts, policy exclusions, no sensitive values in reports, route authorization/content types, UI failures and picker callbacks.

Real Chrome with isolated files and real import routes: default discovery → selected directory → invalid-format reason → import two skills and one MCP → three imported entries after rescan. Verified persisted MCP `enabled:false`. This used a standalone component acceptance page, not the complete desktop workflow. The native picker was mocked in component tests; its OS dialog was not manually verified. No real model or imported tool was executed.

Read-only discovery on the actual computer found 501 skills and two MCP entries, with the skill-root count limit reached. No test content was imported into the user's configuration. Automatic approval review rejected the isolated desktop launch, returning only `blocked by policy`; full desktop acceptance was not performed. Test pages and services were closed. Cleanup of temporary files/scripts was also rejected with `blocked by policy`; they remain under `.local/import-acceptance*`. Type checks, frontend build and test logs: `.local/import-ui-types.log`, `.local/import-typecheck.log`, `.local/import-build.log`, `.local/import-tests.log`.

## Desktop follow-up acceptance (2026-11-27)

Restarted the old preview; its new import API returns 501 skills and two MCP entries. A complete Electron application with a separate data directory passed: Settings → Import/Export → Add directory → native Windows folder picker → path return → discovery → invalid-skill skip reason → import two skills and one MCP → automatic rescan → three imported entries. Another scan offers nothing new. A duplicate API submission adds zero and reports three existing entries. Persisted MCP configuration remains `enabled:false`. The native dialog was operated with computer-use, not mocked.

Writes were confined to the test profile, with no test skills imported into the normal user profile. An inherited Hermes path was still scanned read-only; bundled skills were skipped and all three imported entries came from fixture directories. This is not model-capability validation. The isolated desktop window was closed; the normal preview remains open. Automatic approval review rejected stopping the remaining test server (8903/8904) and deleting temporary files with blocked by policy; that server and temporary files remain. The previous desktop-launch blocker is resolved. Duplicate-import evidence: `.local/desktop-import-acceptance-result.json`.
