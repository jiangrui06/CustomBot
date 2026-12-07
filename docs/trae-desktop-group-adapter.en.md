# Trae personal desktop group adapter (experimental)

> Current status (2026-12-03): Safe self-service recovery is implemented, and two real Trae rounds passed through the native CustomBot desktop group UI. The 2026-11-30 record below is historical; its lack of recovery UI and browser-only acceptance are no longer current. See [current implementation and acceptance](reliability-20261203.en.md).

2026-11-30. CustomBot group messages dispatch through the existing Custom ACP driver to the local personal Trae desktop and return results automatically. Manual task/result copying is not acceptance.

Reuse existing ACP, group coordination, permissions and Playwright over loopback CDP. Official MCP lets Trae call tools; it is not an inbound Trae task API. Enterprise CLI does not represent a personal subscription. This is a separately labelled experimental desktop adapter, not an official personal API. Trae UI updates can break it.

A stable per-project workspace reuses one window; different projects remain separate. A global lease serializes one installation. Existing drafts, busy state and duplicate matching windows block dispatch. Encode multiline prompts into one paragraph and verify exact text before sending. A unique task marker rejects stale completions.

Existing login, quota and native approvals remain in force. Users confirm initial workspace trust; the adapter waits without accepting it. A running Trae without the collaboration port needs a user save/exit first. Cancelling the wait does not stop native execution. Uncertain results retain a lock and require inspecting the original window rather than replaying. Lock recovery still requires diagnosis, without a self-service button, so this is not stable-release readiness.

Evidence: .local/trae-group-acceptance. A real group dispatch wrote domain.mjs through Trae and returned automatically; failed attempts are retained. Three-agent handoff completed: Trae wrote domain.mjs; Hermes wrote cli.mjs and its group mention automatically handed off to DeepSeek, which wrote both test files. The coordinator independently ran all 21 tests successfully (exit 0). DeepSeek did not execute shell commands and is not credited with running them. Both consecutive fixed-workspace calls passed: 11:18:47–11:19:18 ran tests and saved acceptance.log; 11:19:42–11:20:06 verified it and wrote reuse-round-2.json (Asia/Shanghai). Both automatically returned distinct REUSE-ROUND-1 / REUSE-ROUND-2 replies. PID 39252, window 657410 and one collaboration window were unchanged. Evidence: .local/trae-group-acceptance/window-reuse-evidence.json. Timeout cleanup removes only an exact owned unsent draft; user edits and dispatched content are preserved. 33 automated checks passed; the state module passed all 6 checks after adding draft protection. Frontend/backend type checks passed. Automatic approval rejected Electron startup with blocked by policy. The browser UI of the same server triggered the real native Trae desktop. No installer generated.

## Sources / 來源 / 来源
- Checked 2026-11-30: https://docs.trae.cn/ide_add-mcp-servers
- https://docs.trae.cn/ide_mcp-server-install-links
- https://playwright.dev/docs/api/class-browsertype#browser-type-connect-over-cdp
- Existing dependency: playwright-core 1.65.1, Apache-2.0. No new library or third-party adapter copied.
