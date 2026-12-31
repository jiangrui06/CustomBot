# CustomBot user guide

[Project home](README.en.md) · [Workspace tour](showcase.en.md) · [简体中文](custombot-guide.zh-CN.md) · [繁體中文](custombot-guide.zh-TW.md)

Start with one assistant. Once it replies, invite a second assistant to check the work. This guide covers CustomBot 0.1.6 for Windows x64.

[Watch the 47s video](https://cdn.jsdelivr.net/gh/jiangrui06/CustomBot@a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4) · [Download MP4](https://raw.githubusercontent.com/jiangrui06/CustomBot/a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4)

## Install or update

Download the installer from the [Windows x64 release page](https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.6). The installer is unsigned. Open PowerShell in the download folder, run this command and compare the result with the SHA-256 published on the release page.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\CustomBot-0.1.6-setup.exe
```

On 0.1.4 or earlier, quit from the system tray and upgrade manually once using the original installation scope and folder. In-app update checks are available from 0.1.5. Save your work and let running tasks finish before updating.

## Connect your first assistant

Open **Settings → AI** and choose the option that matches your setup.

| Tool | Before connecting | Next step |
| --- | --- | --- |
| Local tools such as Codex or Claude Code | Install the tool and sign in there | Open **Add Bot → Auto-adapt**, scan, select the tool and verify a real reply. If it is missing, specify the installation folder or command. |
| Cloud models | Have your provider account or API key ready | Set up the provider under **Connections** and choose a model your account can access. |
| Ollama, LM Studio or a self-hosted service | Start the server and load a model | Scan local addresses or enter a complete OpenAI-compatible base URL, usually ending in `/v1`. |

Scanning finds a possible connection. Verification sends a real request and may use your quota. Even when the tool runs on your computer, your model provider and external MCP services may receive task content. Start with sample data and grant access to the folders and tools the task needs.

Use **+** in the sidebar to create an assistant. Open its name or action menu to edit the model, instructions, MCP and skills. Start a private chat with “Please reply only with Ready.” Once it answers, try asking it to read a sample file.

## Create a project chat

1. Choose **+ → Create project**. Name the project, add members and select a lead. You can leave the folder empty for a discussion.
2. Put standing instructions in the project bulletin and the current task in the first goal. Try “Use the attached orders to build a restock sheet. Show the shortfall for each product and how you calculated it.”
3. **Create project** keeps the goal as a draft. **Create and start** sends it immediately.
4. The lead answers ordinary messages by default. Use `@name` to ask a different member. If you want the chief assistant to delegate, check that it has joined the group. When a review depends on a file, wait for the file before requesting the review.

Check the files, tool results and outstanding items. Each recipient gets a copy of the attachment. When several assistants edit the same material, choose one to save the final version.

## Find discussions and files

On the local desktop, open a regular project group that has finished setup. [See screenshots](showcase.en.md#find-the-right-teammates)

- **Thread** — Select **Start a thread** on a message or open its reply count. **Follow up in the group** adds a quote to the composer. Everyone in the group can see the message once you send it. Use a private chat for sensitive questions.
- **Group details** — Open **Files** for attachments, **Handoffs** for requests and replies, or **Members** for the lead and private chats. A dialog replaces the side panel in narrow windows.
- **Earlier files** — The list covers loaded messages in the current conversation. Switch back to the original conversation and load earlier messages. Text previews show up to 64 KB. Open the original attachment to check the entire file.
- **Assistants** — Search by name or role, chat privately or edit settings. Illustrated eyes follow the pointer on hover. The system’s reduced motion setting disables the effect. Custom portraits are still available.

## Save references and change the interface

- Open **Knowledge & memory**, import UTF-8 TXT or Markdown files and choose which assistants or projects can use them. Personal memories stay private by default.
- Preview and add assistants from templates. External apps still need separate authorization. If prompted for Composio, choose **Open settings** and save the project key, then return to Apps to authorize your account. The project key and model API key serve different purposes.
- The default language is Simplified Chinese. Switch languages in **Settings → This app**. Choose **Lakeside** in **Settings → Appearance** or switch back to the previous theme.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| A tool appears in a scan but fails verification | Check sign-in, model access and quota. Confirm that the installed version exposes a callable CLI or compatible ACP command. |
| An assistant replied but the file is missing | Check the attachments and tool results in the original conversation. Ask the assistant to attach the file or identify the unfinished work. |
| The app says it is offline and a reply is missing | Live replies pause while offline. Reconnect and check the original conversation before submitting the task again. |
| Check the version and icon | Open **About** and confirm version 0.1.6. The installer refreshes the default desktop and Start menu shortcuts. If a pinned taskbar icon stays out of date, quit and reopen the app. Unpin and pin it again if needed. |

When [reporting an issue](https://github.com/jiangrui06/CustomBot/issues), include the version, steps and error message. Remove accounts, keys, personal paths and private project content from screenshots and logs.
