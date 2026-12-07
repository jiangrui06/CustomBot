# AI discovery: isolated environment regression — 2026-12-03

[简体中文](ai-discovery-environments-20261203.zh-CN.md) / [繁體中文](ai-discovery-environments-20261203.zh-TW.md)

Scope: existing Windows discovery, no new providers, framework or disk-wide traversal. Source 0.1.5; baseline `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`. System PATH, registry, ACLs, formal chats and provider accounts are unchanged. No installer was generated.

Isolated cases cover quoted PATH entries, Unicode/spaces/parentheses/ampersands, commands with explicit extensions, executable-looking directories, absent files, repeated/case-variant paths, and rescanning after install/removal. Fixes preserve filename lookup, require files and deduplicate. Temporary directories model per-user, system and 32-bit installation layouts; they do not establish support across actual OS versions or architectures.

Automatic WorkBuddy discovery prefers an installation with its runtime; explicit manual selection remains authoritative even when incomplete. Input inventory arrays remain unchanged. Folder-only Kimi discovery no longer borrows an external PATH CLI. Claude, Cursor and Antigravity GUI-only installs are not labeled callable CLIs. EACCES is injected for a temporary path without modifying ACLs.

Ollama/LM Studio cases simulate HTTP 401/403/500/503, no models, mixed malformed model entries, timeout, refusal and denied redirects. Null entries no longer discard valid models. Failures do not create successful connections. Network failures use rejected-response injection, not real fault-latency measurements.

Existing discovery and adapters are reused without third-party additions. New tests: `server/ai-discovery-environments.test.ts` and `server/ai-discovery-services.test.ts`. Fake executables only prove discovery, not execution, login or successful model calls.

Evidence in `.local/discovery-environments-20261203`: `before.log` (initial 7 failures/8 passes), `services-before.log` (malformed list failure), `final-tests.log`, `typecheck.log`. Native evidence: `native-report.json` and `native-scan.png`.

Final result: 9 files, 92 passed, 17 platform-conditional skips; backend TypeScript passed. The two new files contain 26 tests. Two native Electron scans took 1384/1254 ms, each returning 11 candidates including one identifiable fake Codex path fixture. Distinct real Codex installations retain separate candidates. Real inventory included Hermes, Codex, DeepSeek Harness, ZCode, Kimi Code, WorkBuddy and Trae; Antigravity lacked a runtime and Ollama lacked models. These are observations of this machine at that time.

Each scan had unique IDs. Folder-only scanning returned only its fixture and returned none after removal. No fixture execution, adaptation verification POST or Bot creation occurred. App, server, temporary profile and installation directory were cleaned up. The unchanged frontend build used this round's source server. The first acceptance script omitted clicking the Add Bot tab; correcting the script passed. That locator timeout was not a product scanning failure.

Real scans use a separate profile, read the current machine inventory and include a temporary path fixture. They do not verify connections or create Bots. macOS/Linux, enterprise group policies, network drives, actual permission restrictions, other Windows versions and all installers are not comprehensively accepted. Registry views and Start menu discovery retain existing behavior; this round does not edit the real registry to construct scenarios. The installed application is unchanged.
