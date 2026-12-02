# CustomBot user guide

2026-11-26

## Assistants

Use + in the sidebar to create an assistant. Open its name or action menu to edit its model, instructions, MCP and skills. Ask the chief assistant to help organize your work.

## Models and local coding tools

Configure model connections in Settings → AI, then select one for each assistant. OpenAI-compatible servers need their complete base URL, usually ending in /v1. Codex and Claude Code run on your computer and require their own installation and sign-in.

## Project chats

Choose + → Create project, enter the project directory and select members and a lead. Check tool results and produced files when assessing completion.

## Knowledge and memory

Open + → Knowledge & memory to import UTF-8 TXT or Markdown files and select the knowledge available to assistants or projects. Personal memories are not shared automatically.

## Language and interface

Settings is always available in the sidebar. Language selection is at the top of This app. Simplified Chinese is the default; Advanced mode exposes less common controls.

## Troubleshooting and feedback

For connection problems, verify the model server address and reachability. For CLI failures, check installation and sign-in. Record the operation, error and app version when reporting a problem; omit credentials. Desktop file access requires the appropriate execution environment. No public support or release website is configured for this preview.

## CustomBot

A personal assistant and project workspace with a chief assistant, custom agents, project chats, knowledge and memory.

Windows desktop preview. Coding tools run locally; model services and external MCP connections may use the network.

Built on open-source components. Original licenses and attribution are preserved in LICENSE, NOTICE and third_party.

Verification: 26 Simple/Advanced settings pages showed no old brand. Help and About opened inside the app without external pages. Relevant brand, locale, help/about and native-text tests and the full build passed. Interface names changed; protocol/storage identifiers, third-party licenses and historical messages remain intact. No installer or commit.

## Templates and app connections

In simple mode, choose “+ → Templates” to preview and add a preset assistant. External apps mentioned by a template still need separate authorization. For an app whose connection service is not configured, select “Open settings” to go directly to the Composio project key field. Save a valid key, then reopen Apps to authorize the relevant account. This key is separate from your model API key.
