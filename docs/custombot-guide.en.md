# CustomBot user guide

[CustomBot](README.en.md) · [Explore the full walkthrough](showcase.en.md)

Local tools run on your computer. Cloud models and external MCP services may require network access.

## Assistants

Use + in the sidebar to create an assistant. Open its name or action menu to edit its model, instructions, MCP and skills. Ask the chief assistant to help organize your work.

## Connect a tool or model service

Start in **Settings → AI** to connect a local CLI, a desktop tool, or a model server.

**Local tools.** Choose **Add Bot → Auto-adapt**. If your tool is missing, select its installation directory or enter a working launch command. Sign in to Codex or Claude Code in the tool itself before verification.

**Cloud accounts and keys.** Select your provider under **Connections**, configure it, then choose a model for the assistant. For **Ollama or LM Studio**, start the server and load a model before scanning. For another OpenAI-compatible endpoint, enter its full base URL, usually ending in `/v1`.

## Project chats

Choose + → Create project, enter the project directory and select members and a lead. Check tool results and produced files when assessing completion.

## Knowledge and memory

Open + → Knowledge & memory to import UTF-8 TXT or Markdown files and select the knowledge available to assistants or projects. Personal memories are not shared automatically.

## Templates and app connections

Open the templates view to preview and add a preset assistant. External apps mentioned by a template still need separate authorization. For an app whose connection service is not configured, select “Open settings” to go directly to the Composio project key field. Save a valid key, then reopen Apps to authorize the relevant account. This key is separate from your model API key.

## Language and interface

Simplified Chinese is the default language. To change it, open Settings → This app in the sidebar.

## Troubleshoot a connection

If the scan finds only a desktop executable, check whether the tool provides a callable CLI or an ACP-compatible command. If verification finds no models, check model selection and account access in the original tool. For an exhausted quota, wait for a reset or select another available model.

Include the app version, steps, and error message when reporting a problem. Redact keys, account details, and private paths first. [Report an issue](https://github.com/jiangrui06/CustomBot/issues) · [Downloads and updates](https://github.com/jiangrui06/CustomBot/releases/latest)
