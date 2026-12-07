# Extended local app acceptance

Date: 2026-11-27. Existing local runtimes and authentication were used with isolated temporary CustomBot configuration and bot data. No third-party components were installed, user model configuration changed, or installer generated.

Codex and WorkBuddy completed a real JSON sorting and summation task correctly: `[2,2,5,7]`, `16`. WorkBuddy also passed install discovery, automatic configuration, and repeated desktop validation without duplicating or overwriting configuration.

Hermes returned an upstream Ollama HTTP 404 for the task and is not considered usable. Installed DeepSeek Harness failed its model call because the deepseek-official route lacked an API key. Trae desktop was found but traecli was not; its model was not tested. Ollama returned HTTP 200 with an empty installed-model list; inference was not tested. Claude and Cursor Agent CLIs were not found in product-known paths or PATH; this is not an exhaustive disk inventory.

Fixed a false positive: connection checks previously accepted any nonempty response, including Hermes upstream errors returned as assistant text. Checks now require the requested OK acknowledgement; other responses fail with secret redaction. A regression test uses the observed error format. The initial Hermes ok:true result is superseded by the task failure.

Desktop coverage: nonexistent manual paths produce an error without silently falling back; automatic connection, real response, repeated validation with unchanged configuration, rescanning, and Trae prerequisite guidance. Isolated windows and services on ports 8911/8912 were closed afterward.

Extended automation: 87 passed, 17 platform-conditional skips. After the fix, 31 related regression tests passed; these sets overlap and must not be added. Type-check and server build results are in the logs. Complex development tasks, every installed version, and other platforms were not validated.

Evidence: `.local/local-ai-matrix-fixed.log`, `.local/local-ai-tasks.json`, `.local/local-ai-desktop-extended.log`, `.local/local-ai-check-regression.log`, `.local/local-ai-typecheck-extended.log`.
