# Trae personal account verification (2026-11-30)

Installed Trae CN 3.4.25 can work on a shared project through its personal desktop UI. The official CLI requires an enterprise account; personal desktop sign-in does not authorize it. MCP lets Trae call tools, not external clients call Trae. No official personal ACP server was found.

The coordinator submitted the task through the desktop UI, then handed files to the existing CustomBot Hermes and DeepSeek drivers. The old fixed-port CDP demo was not used and no dependency was introduced. This is supervised desktop/file handoff, not an unattended in-product group adapter. Window, focus and completion changes remain maintenance risks; no false connected state was created.

Sources checked on 2026-11-30: https://forum.trae.cn/t/topic/44307 , https://forum.trae.cn/t/topic/605056 , https://docs.trae.cn/ide_model-context-protocol . https://github.com/bytedance/trae-agent is a separate MIT agent needing its own model configuration, not personal subscription reuse, and was not adopted.

Isolated project: `.local/personal-trae-team-20261130`. Trae writes the expense domain and handoff. Hermes reads the handoff and implements the CLI. DeepSeek reads both handoffs and writes tests with file tools. The coordinator runs tests independently without weakening the sandbox. Independent assertions live outside the project at `.local/personal-team-acceptance.test.mjs`.

Source guidance now states the enterprise requirement even when the CLI is installed. The installed desktop build has not been updated. No installer was generated.

## Acceptance results
Trae desktop actually created domain.mjs and its handoff. Both Hermes and DeepSeek passed real reply checks. Hermes created cli.mjs; DeepSeek created team.test.mjs. The coordinator ran 27 DeepSeek tests plus 7 independent tests: 34/34 passed, none skipped. Log: `.local/personal-team-final-tests.log`. LocalAiApps component test: 1/1 passed. The guidance change was not checked in the installed desktop build. No installer generated.
