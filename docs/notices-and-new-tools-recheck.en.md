# Notices and newly installed tools: recheck

Date: 2026-11-30. This supersedes the notice-test failure status in the earlier adaptation acceptance report.

## Repairs

The 34 failures were not 34 independent runtime defects. Most assertions still expected MausBot/OpenMausBot branding instead of CustomBot. Some relied on mutable Boat promotion state inherited from preceding tests; others still required the removed Grok migration prompt to take priority.

Updated branding, priority and isolation in `AppNotices.test.ts`. Promotion fixtures are enabled explicitly where needed and restored to CustomBot's disabled default before/after tests. Added a regression check for the disabled default and absence of promotion events. The upstream Boat email protocol keeps its original provider wording. Extended regression corrected the obsolete “still active” expectation for the disabled offer in `announcement-history.test.ts`. No failed tests were skipped, and no disabled promotion or migration popup was reenabled.

## Validation

- All 252 tests across 13 files passed, including 119/119 AppNotices cases, notice queues/history, remote announcements, dialogs and adaptation regression.
- Frontend/backend TypeScript and scoped lint passed. Only tests changed this turn; product assets did not change, so release assets were not rebuilt.
- Real Windows Electron: no automatic Grok popup on fresh launch; Codex discovery and manual WorkBuddy both passed real-model verification and Bot creation. Repeated submission reused the Bot. Compatible API verification used a local simulated model, proving only the UI/HTTP path.
- Dedicated desktop notice acceptance checks a real announcement, Not now, persisted dismissal and no recurrence after reload; see `.local/ai-adaptation-acceptance/notices-desktop-report.json`.
- Not the entire repository suite, macOS/Linux or every live cloud-account notice scenario. No installer, commit or branch was created.

## New tools

| Tool | Local evidence | Current discovery |
|---|---|---|
| Kimi Code 1.5.1 | Installed/running at `E:/Kimi Code`; desktop package version checked | Absent. No standalone Kimi CLI found in PATH/known locations; desktop installation alone cannot create a Bot |
| ZCode 4.0.0 | Installed at `E:/ZCode`; embedded `resources/glm/zcode.cjs --help` succeeds, CLI 0.18.0 | Absent. Exposes a ZCode Protocol app-server; this project has no corresponding driver and cannot use it as generic ACP |
| Old Kimi desktop entry | Registry points to a nonexistent LocalAppData/Programs/kimi-desktop/Kimi.exe | Not evidence of a callable installation or a newly installed tool |

Production discovery returns Codex, Hermes, DeepSeek Harness, WorkBuddy, Trae and Ollama with no models. Discovery is not a successful model invocation. DeepSeek/Hermes/Trae were not called again this turn; no Kimi CLI was installed and no ZCode driver implemented.

The official [Kimi CLI reference](https://www.kimi.com/code/docs/en/kimi-code-cli/reference/kimi-command) documents ACP mode; desktop and CLI have distinct installation entry points. ZCode conclusions use the installed version's help, not assumptions about future versions. Sources checked on the date above.

Evidence: `.local/ai-adaptation-acceptance/final-recheck-tests.json`, `report.json`, `new-tools-scan.json` and screenshots. Acceptance uses isolated profiles; its processes, windows and data are cleaned up while scripts/reports remain. Production Bots and existing installations were not changed.
