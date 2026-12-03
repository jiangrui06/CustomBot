<p align="center"><img src="../electron/resources/custombot.png" width="88" height="88" alt="CustomBot" /></p>
<h1 align="center">CustomBot</h1>
<p align="center"><strong>Give AI tools from different providers a shared project chat on Windows.</strong></p>
<p align="center">Bring coding assistants such as Codex and Claude Code into a team with cloud models or models served by Ollama and LM Studio.</p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5"><img src="media/release-platform.svg" width="225" height="26" alt="v0.1.5 · Windows x64" /></a></p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/download/v0.1.5/CustomBot-0.1.5-setup.exe"><img src="media/download-windows-en.svg" width="260" height="56" alt="Download for Windows · Windows x64 desktop installer" /></a></p>
<p align="center"><a href="media/three-bot-relay.mp4">Watch the three-bot relay</a> &nbsp;·&nbsp; <a href="showcase.en.md">Feature gallery</a> &nbsp;·&nbsp; <a href="https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5">Release notes</a></p>
<p align="center"><a href="../README.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · English</p>

## Three AI tools build a ticket status report

A ticket moves to “doing” and later reopens. Which column should count it? In the project room, the chief assigns the request to Codex. The workers themselves initiate the next two handoffs.

[![The chief dispatches to Codex, WorkBuddy implements the counter, ZCode writes tests, and the chief reports to the original room](media/three-bot-relay.webp)](media/three-bot-relay.mp4)

- **00:07 · Chief → Codex.** Codex turns “count only the latest status of each ticket” into seven acceptance cases and sends `cases.json` to WorkBuddy.
- **00:24 · WorkBuddy → ZCode.** WorkBuddy implements `summarizeTickets`, checks all seven cases, and sends the code and fixtures to ZCode as a ZIP.
- **00:39 · ZCode → WorkBuddy.** A native confirmation dialog interrupts the first review. After a clarification during the recording, ZCode delivers its edge-case tests in a chat reply. WorkBuddy saves and runs them.
- **00:57 · Chief → original room.** The results travel back along the assignment chain. The chief reruns the suite in the shared workspace and posts the files and outcome (8 passed).

[67-second edit](media/three-bot-relay.mp4) · [Continuous room recording](media/three-bot-room.mp4) · [Seven fixtures](examples/ticket-status/cases.json) · [Implementation](examples/ticket-status/tickets.mjs) · [Tests by ZCode](examples/ticket-status/tickets.test.mjs) · [Earlier two-bot recording](media/chief-handoff.mp4)

Recorded in an isolated Windows workspace. The demo connection used GLM-5.3-Flash through the local ZCode account, with low reasoning effort and a 600-second reply timeout (default 180 seconds). The original room later confirmed that WorkBuddy would execute the tests written by ZCode.

## One project, several AI teammates

Ask Codex to write a regression test, hand the changes to another assistant for review, and save the acceptance rules in the project knowledge base. Each bot has its own model, instructions, MCP tools, and skills.

## Which AI tools can I connect?

| What you use | Examples | How to connect |
| --- | --- | --- |
| Coding assistants | Codex, Claude Code, GitHub Copilot CLI, Cursor Agent, Kimi Code, DeepSeek Harness, Hermes, Mistral Vibe | Scan your PC under **Settings → AI**, then select the tool you want to connect. |
| Desktop apps | WorkBuddy, Trae, ZCode | Scanning can find the installation. Creating a bot requires a callable runtime for that version. See the ZCode release note below. |
| Cloud model services | OpenAI, Anthropic, Google AI Studio, xAI, OpenRouter, Mistral, Groq, Cerebras | Configure your account or API key in provider settings and choose a model your account can access. |
| Local models and self-hosted endpoints | Ollama, LM Studio, other OpenAI-compatible servers | Start the server and load a model. Scan the default local addresses or enter a custom URL. |

The provider catalog also includes Antigravity, Cline, Droid, Command Code, Kiro, Devin, Qwen. For a custom tool, enter a compatible ACP launch command manually. [Browse the built-in driver catalog](../src/lib/built-in-instances.ts)

**Discovery and verification happen separately.** A scan lists the tools and services it finds on your PC. After you select one, CustomBot sends a real request and creates the bot once it receives a reply. The projects below show a few of these tools working together.

## Start your first project chat

1. Install the desktop app, then open **Settings → AI → Add Bot → Auto-adapt**. Scan the computer, choose a portable installation directory, or enter a CLI command or compatible API manually.
2. Select a tool and verify that it can reply. Create its bot using the tool’s own account, model and quota.
3. Create a project chat, select its members and working directory, and **@mention a member** to assign the first task.

Try this in the project chat. Substitute the names of two bots you have connected.

> @Developer Find the test command for this repository and give me the file path. @Reviewer Check that file and list the dependencies I need before running the tests.

## Follow a handoff on the desktop

| Discovery · Choose a local tool | Team map · See each member and its engine |
| --- | --- |
| [![Discovery · Choose a local tool](media/tool-discovery.png)](media/tool-discovery.png) | [![Team map · See each member and its engine](media/team-map.png)](media/team-map.png) |
| Ticket fix · Compare test results before and after | Project knowledge · Save acceptance rules for the next task |
| [![Ticket fix · Compare test results before and after](media/ticket-regression.png)](media/ticket-regression.png) | [![Project knowledge · Save acceptance rules for the next task](media/knowledge.png)](media/knowledge.png) |

[Explore the full walkthrough](showcase.en.md)

## Inside a project chat

> Support uploaded the same tickets twice. Remove the duplicates, keep the latest titles, and preserve the original queue order.

1. **Codex reproduced the bug.** It wrote a regression test specifying the expected titles and queue order after a second upload.
2. **WorkBuddy fixed the merge.** Matching ticket IDs update existing records. New tickets go to the back of the queue.
3. **ZCode covered the edge cases.** It tested duplicates within one incoming batch and within historical data, and checked that the input arrays kept their original values.

The coordinator saved the code from the chat and ran it locally. All three tests failed against the original implementation and passed against the fix. [Inspect both implementations and the tests](examples/ticket-import)

## More projects

| Task | Who did what | What you can inspect |
| --- | --- | --- |
| **CI release checker** | WorkBuddy parsed test statuses, ZCode decided whether to ship, Codex rendered the Markdown report, and DeepSeek Harness supplied five fixtures. | [9 runnable tests](examples/release-check) |
| **Filtered CSV export** | WorkBuddy specified the format, Trae built the export, and DeepSeek Harness wrote the tests and handed them back to Trae to run. | [Board source and 70 tests](../projects/team-taskboard) |
| **Warehouse restocking** | WorkBuddy sent the orders and its restock sheet to Codex. Codex checked the rows and confirmed shortages of 16 and 13 units. | [Original orders and restock sheet](examples/warehouse) |

## Multi-agent collaboration

<p align="center"><a href="media/team-handoff-en.svg"><img src="media/team-handoff-en.svg" width="850" alt="A user asks the project chat for a restock plan. The chief assigns the calculation to WorkBuddy and the review to Codex. The bots exchange the orders and restock sheet, then return the checked figures to the original chat." /></a></p>

The warehouse run documents the handoff between WorkBuddy and Codex. The chief’s assignment and final report illustrate how project chat coordination works. [See the recorded handoff](showcase.en.md#review-a-business-delivery) · [Original orders](examples/warehouse/orders.csv) · [Restock sheet](examples/warehouse/restock.csv)

[Connection settings](../src/components/AiConnectionHub.tsx) · [Tool discovery](../server/ai-adaptation.ts) · [Provider drivers](../server/drivers) · [Project chat integration test](../server/room-coordination.e2e.test.ts)

## Run from source

<details>
<summary>Development setup, commands and tests</summary>

Use Node.js 24 or later and pnpm 10.33.0.

```sh
git clone https://github.com/jiangrui06/CustomBot.git
cd CustomBot
pnpm install --frozen-lockfile
```

After installing dependencies, run one command per terminal. Keep the API (8799) and UI dev server (5199) running while you launch the desktop shell.

```sh
pnpm dev:server
pnpm dev
pnpm dev:desktop
```

Run the example tests and build the UI and server

```sh
pnpm exec vitest run server/desktop-agent-discovery.test.ts server/ai-adaptation.test.ts
node --test docs/examples/release-check/release.test.mjs docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
pnpm build
pnpm build:server
```

</details>

## Source and releases

CustomBot builds on the open-source edition of OpenMausBot. Electron hosts the desktop window, and a local service manages tool processes and sessions. The Windows edition adds software discovery, tool connections, an installation wizard and in-app updates. [Upstream project](https://github.com/milind-soni/OpenMausBot)

The demo was recorded on the 0.1.5 Windows release. The public source uses the installed WorkBuddy CLI. It detects ZCode desktop installations and requires a manually configured ACP command to call a model.

Versions through 0.1.4 require one manual upgrade. From 0.1.5 the app can check for updates. Windows installers are unsigned and releases include SHA-256 checksums. [Releases and checksums](https://github.com/jiangrui06/CustomBot/releases/latest)


[Apache-2.0](../LICENSE) · [Third-party notices](../NOTICE) · [Original MIT notice](upstream/LICENSE-CustomBot-original-MIT.txt)

## Documentation and support

[User guide](custombot-guide.en.md) · [Explore the full walkthrough](showcase.en.md) · [Releases and checksums](https://github.com/jiangrui06/CustomBot/releases/latest) · [Report an issue](https://github.com/jiangrui06/CustomBot/issues)
