# LAN model and workspace layout acceptance

Date: 2026-11-26. Simplified Chinese remains the default. Development preview only: no installer, ZIP, branch or commit.

## Decision and reuse

Retain OpenMausBot agents, groups, connections, tool execution and storage. Adapt existing React/Tailwind components without new frameworks. Pin the chief, scroll agent/project groups, place search/create actions at the top and models/knowledge/settings at the bottom. Welcome choices use two columns on wider windows and one on narrow windows, retaining shortcuts and behavior.

References consulted today: [Cherry Studio](https://github.com/CherryHQ/cherry-studio) for agent/model organization and [Open WebUI Workspace](https://docs.openwebui.com/features/workspace/) for task categories and creation actions. Cherry Studio is AGPL-3.0; interaction inspiration only, no copied code, assets or dependencies. Open WebUI is an official documentation reference only. Both have maintained public projects or documentation; no third-party version was integrated, and maintenance stays with existing components.

## Connection

Saved “局域网 Gemma” and “本地模型助手” in the preview, preserving existing agents' model choices. Base URL: http://192.168.50.231:8001/v1. Discovered gemma-4-26B-A4B-it-uncensored-FP8-W8A16; the server reports vLLM and a 131072 context limit. No authentication is required. The upstream form/driver requires a nonempty key, so the existing local-provider placeholder pattern is used with not-required (not a secret), accepted by the actual server. No protocol rewrite or desktop permission bypass.

## Verification

- 121 relevant automated tests passed, including 4 sidebar and 14 setup-choice tests. Full TypeScript/frontend build passed with existing chunk-size/CSS optimization warnings.
- Both Chinese catalogs cover 11922/11922 strings; all 16 catalogs validated.
- Real Chrome: search, agent/project/knowledge dialogs, model settings entry and no horizontal overflow at 850px passed.
- Real model: direct request returned 42; application streaming driver returned the correct Chinese arithmetic answer; a message sent from the actual Electron composer received the requested Chinese desktop-connection response.
- Real agents_find_tool calls succeeded. File reading did not pass: agents_select_computer was denied and the independent development backend lacks the private Electron grant. No bypass or claim of accepted local-file operations. This failure path still displays an upstream raw English error; model-generated English is also separate from interface localization.
- Dark theme, phone-sized windows and long-name stress scenarios were not separately accepted in this change.

Automatic approval blocked stopping/restarting the old preview (blocked by policy). Source and build are saved; quit the preview and reopen .local/Start-Preview.cmd to refresh the running window. The separate original OpenMausBot installation was untouched. Evidence: verification/custombot-0.1/workspace-*.png and local-model-conversation.json.
