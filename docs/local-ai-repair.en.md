# Hermes, DeepSeek and Trae connection repairs

2026-11-27. Hermes had an Ollama URL missing `/v1` and a retired default model, deepseek-v4-flash:0731 (410). Keeping the same service and credentials, the default was changed to the advertised deepseek-v4.1-flash. The original configuration was backed up alongside it. Its real connection check passed.

DeepSeek desktop used the jj route while its ACP profile was empty. Desktop routing was adapted to the ACP acp and llm-pi-ai entries, retaining native credential references and backing up the original patch. Product authentication detection now recognizes the active custom route, and default selection preserves the session model. Its real connection check passed.

The official Windows installer installed Trae CLI 0.217.0, preserving existing commands. Discovery now includes its install directory. This build rejects login --from-app and requires official enterprise login. Login has not succeeded, so model and development acceptance remain unverified.

84 automated tests passed, 17 platform skips; type checks and server build passed. Hermes produced the module, CLI and handoff in `.local/repair-development-project`. DeepSeek shell execution still faces native Windows sandbox ACL restrictions. Permissions were not weakened; file-tool development and coordinator-run tests do not establish restored terminal execution. The first approval wait timed out because the test harness lacked an approval handler; the subsequent handler permits only designated artifact operations.

Evidence: `.local/repair-real-development.log`, `.local/deepseek-repair-check.log`, `.local/deepseek-real-development-retest.log`, `.local/repair-development-tests.log`, and project handoffs/tool events. No installer, commit or branch was created.

Sources reviewed 2026-11-27: [Ollama official compatibility API](https://github.com/ollama/ollama/blob/main/docs/api/openai-compatibility.mdx), [Trae official installation](https://docs.trae.cn/cli_get-started-with-trae-cli-2).

Artifact acceptance: Hermes created domain.mjs and the initial CLI. DeepSeek used file tools to implement --help and write its handoff. The coordinator ran the final six independent tests; all passed. This excludes Trae and does not establish restored DeepSeek terminal execution.
