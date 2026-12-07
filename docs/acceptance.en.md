# CustomBot 0.1 Windows preview acceptance

2026-11-26; Windows x64, Node.js 24.20.0, Electron 43.7.9, Codex 0.171.0-alpha.13.2; upstream 868a474. No commit, push or new branch.

Deliverables: release/CustomBot-0.1.0-setup.exe (unsigned), release/CustomBot-0.1.0-x64.zip. The local .local/Start-Preview.cmd opens an isolated profile with an assistant, a real project and example knowledge.

## Passed
- Final typecheck and production build. Nine regression files: 303 passed, two Windows-inapplicable POSIX permission/ownership checks skipped. Four server integration files: 33 passed, covering cancellation, restart recovery, room coordination and exclusion of private notes from assembled project prompts. These integration tests use simulated CLIs, not real Claude. Additional creation/draft/folder checks passed; batches overlap and are not summed into an inflated total.
- Real Codex file creation and readback; two Codex assistants actually delegated, wrote a web page and verified it through shell. The chief created an assistant and a two-member project group through chat.
- Real Codex followed a Skill and called a controlled MCP test service for a unique value. Disabling the connection and Skill removed tool availability without further calls.
- Browser knowledge creation, Markdown import and project binding; a real model answered unique facts with a source. Automated coverage includes Chinese retrieval, update/delete/unbinding, scope separation and rollback.
- Packaged desktop UI assistant creation, project creation and task submission; real Codex wrote desktop-ok.txt and verified DESKTOP-CODEX-OK.
- A real command was stopped during its 30-second delay before writing: after 35 seconds the late file did not exist and the task was idle.
- 480px dialog, light/dark rendering, Escape and focus restoration, retained error drafts and binding-load protection.
- Installer and uninstaller exited zero. The installed app retained assistants, project, transcript and output; uninstall removed the executable while retaining isolated data and project files.

## Limits
The user deferred real Claude Code and cross-driver acceptance because Claude is absent; its driver and UI remain. Older-version upgrades, fresh account login, every provider/MCP combination, very long Chinese paths, multi-day load and other platforms remain unverified. Folder serialization covers app-managed turns only, not external processes, parent/child folders or arbitrary absolute-path writes. Knowledge scope is automatic retrieval/injection scope, not an OS sandbox.

The first goal collaboration included one extra read-only member verification; no duplicate file was created and the task settled. No complex-project turn-count or cost guarantee is established. This runnable preview does not claim every original A01–A14 subcase or release gate passed; especially A06 cross-driver work and upgrades remain pending.

Test browsers, desktop processes and servers were closed and the temporary install removed. Useful evidence and isolated preview data remain. Existing user CLI settings were not modified.

[Home](verification/custombot-0.1/final-home.png) · [Knowledge](verification/custombot-0.1/final-knowledge.png) · [Desktop delivery](verification/custombot-0.1/desktop-project.png) · [Evidence](verification/custombot-0.1/summary.json) · [Install](verification/custombot-0.1/install-evidence.json) · [SHA-256](verification/custombot-0.1/artifacts.json)

## 2026-11-26: Language settings update

Settings opens the app page with a language selector at the top. New installations default to Simplified Chinese; existing device choices take priority, including an explicit System choice. New workspace, assistant, project and knowledge UI text supports Simplified Chinese, Traditional Chinese and English. Untranslated upstream advanced content and missing new strings in other languages fall back to English.

Validation: 83 automated tests, type checking and production build passed. Real Chrome with an English system locale verified the Chinese default, immediate three-language switching and reload persistence. The packaged Windows desktop retained English after a full restart and switched successfully to Traditional and Simplified Chinese. Tests used isolated data and made no model calls.

[Desktop language settings](verification/custombot-0.1/language-desktop.png). Installer and ZIP updated; installation/uninstallation was not repeated for this patch. Updated hashes are in language-artifacts.json; the original artifacts.json describes the initial build.
