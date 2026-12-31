<p align="center"><a href="../README.md">简体中文</a> &nbsp;·&nbsp; <a href="README.zh-TW.md">繁體中文</a> &nbsp;·&nbsp; <strong>English</strong></p>
<p align="center"><img src="media/custombot-team.png" width="100%" alt="Four colorful assistants working together with a checklist, pencil, laptop and paper plane" /></p>
<h1 align="center"><img src="../public/app-icon-192.png" width="36" height="36" alt="" /> CustomBot</h1>
<p align="center"><strong>Bring your AI assistants into one project chat.</strong></p>
<p align="center">Give the brief once in CustomBot for Windows. Ask one assistant to prepare the files, another to check them, and the lead to report back to the group. Follow up with anyone without copying the conversation between apps.</p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/download/v0.1.5/CustomBot-0.1.5-setup.exe"><img src="media/download-windows-en.svg" width="260" height="56" alt="Download for Windows · Windows x64 v0.1.5" /></a></p>
<p align="center"><a href="media/three-bot-relay.mp4">67s demo</a> &nbsp;·&nbsp; <a href="showcase.en.md">Tour</a> &nbsp;·&nbsp; <a href="custombot-guide.en.md">Guide</a> &nbsp;·&nbsp; <a href="https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5">Releases</a></p>

> **Windows x64 download · 0.1.5**. The new group workspace and app icon are currently available only in the **0.1.6 source**. [Version comparison](verification/custombot-phase-5-2026-12-27.en.md)

## See who took the task and what came back

Imagine building a weekend trip planner. Should the first screen show a route or a map? Keep the discussion attached to the original message. Once the route is settled, ask another assistant to check the schedule.

[![Project list on the left, the travel planning chat in the center and four replies to one decision on the right](media/group-topic.png)](showcase.en.md)

*0.1.6 source preview · Captured in an isolated workspace with scripted replies and sample data.*

| What you want to do | Where to go |
| --- | --- |
| Choose who answers | Type `@name` and describe the deliverable. The project lead answers ordinary messages by default. |
| Follow up on a decision | Start a thread on a message or open its reply count. **Follow up in the group** quotes the message and posts back to the group. |
| Find a file or check progress | Open **Group details**. Files lists attachments, Handoffs shows requests and replies, and Members shows roles and links to private chats. |
| Reuse the same criteria | Add standing instructions to the project bulletin. Assign reference material to projects or assistants in **Knowledge & memory**. |

## Try a two-step handoff

1. Connect a tool or model service in **Settings → AI**. With Auto-adapt, scan first, then select the tool and verify that it replies.
2. Create two assistants named Planner and Reviewer. Choose **+ → Create project**, add both and select a lead. Choose a working folder if they need file access.
3. Send the first message. Wait for the file before sending the second so the reviewer has the right input.

> **You → @Planner**  Plan a Saturday walk from the lake to the pier and park, starting at 10 am and returning by 4 pm. Include arrival times, time at each stop, walking time and an hour for lunch. Attach the CSV here.

> **You → @Reviewer**  Check the CSV row by row. Flag overlaps, missing walks and anything past 4 pm. Give me row numbers and suggested fixes.

You can also add the chief assistant to the group and ask it to delegate and summarize. Open the attachment and check the times against the calculations.

## Watch three assistants build a ticket counter in 67 seconds

Recorded on **Windows 0.1.5**. Each ticket can change status several times, but only the latest status counts. Codex wrote the cases, WorkBuddy implemented the function and ZCode added an edge-case test. The chief reran the tests and posted all three files to the group. All eight tests passed.

[![The chief dispatches to Codex, WorkBuddy implements the counter, ZCode writes tests, and the chief reports to the original room](media/three-bot-relay.webp)](media/three-bot-relay.mp4)

[67-second edit](media/three-bot-relay.mp4) · [Continuous room recording](media/three-bot-room.mp4) · [Seven fixtures](examples/ticket-status/cases.json) · [Implementation](examples/ticket-status/tickets.mjs) · [Tests by ZCode](examples/ticket-status/tickets.test.mjs) · [Earlier two-bot recording](media/chief-handoff.mp4)

<details>
<summary>See timestamps and recording conditions</summary>

- **00:07 · Chief → Codex.** Codex turns “count only the latest status of each ticket” into seven acceptance cases and sends `cases.json` to WorkBuddy.
- **00:24 · WorkBuddy → ZCode.** WorkBuddy implements `summarizeTickets`, checks all seven cases, and sends the code and fixtures to ZCode as a ZIP.
- **00:39 · ZCode → WorkBuddy.** A native confirmation dialog interrupts the first review. After a clarification during the recording, ZCode delivers its edge-case tests in a chat reply. WorkBuddy saves and runs them.
- **00:57 · Chief → original room.** The results travel back along the assignment chain. The chief reruns the suite in the shared workspace and posts the files and outcome (8 passed).

Recorded in an isolated workspace. The local ZCode account used GLM-5.3-Flash with low reasoning effort. The reply timeout was raised from 180 to 600 seconds.

</details>

## Projects you can check yourself

All three duplicate-import tests failed against the original implementation and passed after the fix. [Compare the implementations and tests](examples/ticket-import)

| Task | Who did what | What you can inspect |
| --- | --- | --- |
| **CI release checker** | WorkBuddy parsed test statuses, ZCode decided whether to ship, Codex rendered the Markdown report, and DeepSeek Harness supplied five fixtures. | [9 runnable tests](examples/release-check) |
| **Filtered CSV export** | WorkBuddy specified the format, Trae built the export, and DeepSeek Harness wrote the tests and handed them back to Trae to run. | [Board source and 70 tests](../projects/team-taskboard) |
| **Warehouse restocking** | WorkBuddy sent the orders and its restock sheet to Codex. Codex checked the rows and confirmed shortages of 16 and 13 units. | [Original orders and restock sheet](examples/warehouse) |

## Connect tools and models

| What you use | Examples | How to connect |
| --- | --- | --- |
| Coding assistants | Codex, Claude Code, GitHub Copilot CLI, Cursor Agent, Kimi Code, DeepSeek Harness, Hermes, Mistral Vibe | Scan your PC under **Settings → AI**, then select the tool you want to connect. |
| Desktop apps | WorkBuddy, Trae, ZCode | Scanning can find the installation. Creating a bot requires a callable runtime for that version. See the ZCode release note below. |
| Cloud model services | OpenAI, Anthropic, Google AI Studio, xAI, OpenRouter, Mistral, Groq, Cerebras | Configure your account or API key in provider settings and choose a model your account can access. |
| Local models and self-hosted endpoints | Ollama, LM Studio, other OpenAI-compatible servers | Start the server and load a model. Scan the default local addresses or enter a custom URL. |

The provider catalog also includes Antigravity, Cline, Droid, Command Code, Kiro, Devin, Qwen. For a custom tool, enter a compatible ACP launch command manually. [Browse the built-in driver catalog](../src/lib/built-in-instances.ts)

The current source can use the local WorkBuddy CLI. ZCode builds with the required runtime files have an experimental adapter. If automatic setup is unavailable, you can supply a compatible ACP command. Support for Trae personal accounts is also experimental.

A scan confirms that a tool was found. Usability depends on its version, sign-in status, model permissions and quota. Check which project data you can share before using cloud models or external MCP services.

## What does a bot handoff contain?

Describe your goal in ordinary language. When the chief delegates, it names the recipient, gives the task, attaches the inputs and states the acceptance criteria in separate tool fields. Each teammate gets the context it needs for its step. Results follow the assignment chain back.

<details>
<summary>See an example assignment and reply</summary>

`coordinate_bots`

```json
{
  "bot_ids": ["Reviewer"],
  "message": "Rerun the ticket-counter tests using the attached files.",
  "files": ["E:/demo/cases.json", "E:/demo/tickets.mjs", "E:/demo/tickets.test.mjs"],
  "done_when": "Run the tests. Return passed, failed and failing_cases as JSON."
}
```

For bot-to-bot assignments, the default reply prompt asks for `result`, `files`, `checks` and `gaps`. A test task can request its own fields, as in this example. Verify the counts against the test run.

```json
{"passed": 8, "failed": 0, "failing_cases": []}
```

The recipient gets a copy of the attachment. Keeping constraints in the brief and longer material in files avoids restating the full conversation at every handoff.

</details>

<details>
<summary>Multi-agent collaboration</summary>

<p align="center"><a href="media/team-handoff-en.svg"><img src="media/team-handoff-en.svg" width="960" alt="The chief takes a request from the project room and assigns work to selected bots. Bots hand off briefs, files and intermediate results, using their own configured engines and tools. Results return up the assignment chain for the chief to report to the original room." /></a></p>

A bot can delegate again or report directly to its requester. At each handoff, the receiving bot uses its own engine and tool configuration. [Room coordination tests](../server/room-coordination.e2e.test.ts) · [File handoff tests](../server/handoff-files.e2e.test.ts)

[Connection settings](../src/components/AiConnectionHub.tsx) · [Tool discovery](../server/ai-adaptation.ts) · [Provider drivers](../server/drivers) · [Project chat integration test](../server/room-coordination.e2e.test.ts)


[Group workspace design](group-workspace.en.md)

</details>

## Run the new workspace from source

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
node --test docs/examples/ticket-status/tickets.test.mjs docs/examples/release-check/release.test.mjs docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
pnpm build
pnpm build:server
```

</details>

## Downloads, updates and credits

In-app update checks are available from 0.1.5. For 0.1.4 or earlier, quit from the system tray and upgrade manually once using the same installation scope and folder. The public installer is unsigned. Compare its SHA-256 with the one on the release page.

CustomBot builds on the open-source edition of OpenMausBot. Electron hosts the desktop window, and a local service manages tool processes and sessions. The Windows edition adds software discovery, tool connections, an installation wizard and in-app updates. [Upstream project](https://github.com/milind-soni/OpenMausBot)

[Apache-2.0](../LICENSE) · [Third-party notices](../NOTICE) · [Original MIT notice](upstream/LICENSE-CustomBot-original-MIT.txt)

[Guide](custombot-guide.en.md) · [Tour](showcase.en.md) · [Releases](https://github.com/jiangrui06/CustomBot/releases/latest) · [Report an issue](https://github.com/jiangrui06/CustomBot/issues)
