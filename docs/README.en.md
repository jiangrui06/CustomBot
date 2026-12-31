<p align="center"><a href="../README.md">简体中文</a> &nbsp;·&nbsp; <a href="README.zh-TW.md">繁體中文</a> &nbsp;·&nbsp; <strong>English</strong></p>
<p align="center"><img src="media/custombot-team.png" width="100%" alt="Four colorful assistants working together with a checklist, pencil, laptop and paper plane" /></p>
<h1 align="center"><img src="../public/app-icon-192.png" width="36" height="36" alt="" /> CustomBot · Group chat for AI assistants</h1>
<p align="center"><strong>Bring Codex, Claude Code and your other AI assistants into one project chat.</strong><br />Ask one to draft a plan. Quote the reply and ask another to challenge it. Keep the discussion, assignments and files together.</p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/download/v0.1.6/CustomBot-0.1.6-setup.exe"><img src="media/download-windows-en.svg" width="260" height="56" alt="Download for Windows · Windows x64 v0.1.6" /></a></p>
<p align="center"><a href="showcase.en.md">47s demo &amp; screenshots</a> &nbsp;·&nbsp; <a href="custombot-guide.en.md">User guide</a> &nbsp;·&nbsp; <a href="release-0.1.6.en.md">Upgrade &amp; verify</a></p>

<p align="center">
  <a href="showcase.en.md">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="media/group-topic.png" />
      <img src="media/group-workspace-preview.webp" width="100%" alt="Four assistants in a project chat, from delegation to a quoted follow-up and the final itinerary" />
    </picture>
  </a>
</p>
<p align="center"><a href="https://cdn.jsdelivr.net/gh/jiangrui06/CustomBot@a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4">Watch the 47s video</a> &nbsp;·&nbsp; <a href="https://raw.githubusercontent.com/jiangrui06/CustomBot/a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4">Download MP4 (1.3 MB)</a></p>
<p align="center"><em>Recorded in CustomBot 0.1.6 for Windows x64 with a Simplified Chinese interface, sample data and scripted replies.</em></p>

## Should a travel app open on a map or today’s route?

The chief suggests showing the route first. Open **4 replies** under that message. Codex suggests keeping stops, arrival times and walking distances on the first screen. WorkBuddy points out that you can still check times offline because the itinerary is saved locally.

- **Ask another assistant.** The project lead answers by default. Choose **Follow up in the group** to quote the original message, then ask `@ZCode` “Which detail would get cut off on a narrow phone?” You can edit before sending. Everyone in the group can see the message.
- **Delegate a task.** Add the chief assistant to the group and describe what you need. In **Group details → Handoffs**, match each assignment to the reply.
- **Check the result.** Open the itinerary under **Files** and check that the times add up. Save standing rules for future trips in the project bulletin.

## Try a second opinion. Order 25 units or 29?

Send two messages to try it without uploading your own files.

1. In **Settings → AI**, connect a tool you’ve signed in to, a model API or a local model. Cloud requests can use your quota and send content to your provider.
2. Use **+** in the sidebar to create two assistants named **Planner** and **Reviewer**. Check that each replies in private. Choose **+ → Create project**, add both and pick a lead. Leave the project folder blank for this example.
3. Mention Planner in the group. Wait for the answer, quote it and mention Reviewer. If you already have assistants, use their names instead.

**First message · Calculate the shortfall**

> @Planner Demand and stock on hand are A 48/32, B 27/31 and C 35/22. Show demand, stock and units to order for each product, then give me the totals.

**Second message · Check the method**

> @Reviewer Someone subtracted total stock from total demand and got 25 units. The products aren't interchangeable. Check each row and explain which method is right and why.

<details>
<summary>Check your answer against the source data</summary>

**Order 29 units.** A is short 16 units and C is short 13. The four extra units of B can’t fill either gap. Subtracting 85 from 110 across all products would leave you four units short.

[Original orders](examples/warehouse/orders.csv) · [Restock sheet](examples/warehouse/restock.csv)

</details>

## What else can the team do?

**Fix a ticket importer.** Can you import a ticket twice, update its title and keep its original position without a duplicate? [Compare both implementations and three tests](examples/ticket-import).

**Export a board to CSV.** WorkBuddy defined the format, Trae implemented it and DeepSeek Harness wrote tests for Trae to run. [Board source and 70 tests](../projects/team-taskboard)

<details>
<summary>Explore more projects, assignments and tests</summary>

| Task | Who did what | What you can inspect |
| --- | --- | --- |
| **Ticket counter** | Count each ticket once using its most recent status. | [Fixtures, code and tests](examples/ticket-status) |
| **CI release checker** | WorkBuddy parsed test statuses, ZCode decided whether to ship, Codex rendered the Markdown report, and DeepSeek Harness supplied five fixtures. | [9 runnable tests](examples/release-check) |
| **Warehouse restocking** | WorkBuddy sent the orders and its restock sheet to Codex. Codex checked the rows and confirmed shortages of 16 and 13 units. | [Original orders and restock sheet](examples/warehouse) |

</details>

## Setup and development

Start with the [connection guide](custombot-guide.en.md). From 0.1.5 you can check for updates in the app. The installer is unsigned. [Verify its SHA-256 or upgrade manually](release-0.1.6.en.md).

<details>
<summary>Connect Codex, Claude Code, WorkBuddy, model APIs and local services</summary>

| What you use | Examples | How to connect |
| --- | --- | --- |
| Coding assistants | Codex, Claude Code, GitHub Copilot CLI, Cursor Agent, Kimi Code, DeepSeek Harness, Hermes, Mistral Vibe | Scan your PC under **Settings → AI**, then select the tool you want to connect. |
| Desktop apps | WorkBuddy, Trae, ZCode | Scanning can find the installation. Creating a bot requires a callable runtime for that version. See the ZCode release note below. |
| Cloud model services | OpenAI, Anthropic, Google AI Studio, xAI, OpenRouter, Mistral, Groq, Cerebras | Configure your account or API key in provider settings and choose a model your account can access. |
| Local models and self-hosted endpoints | Ollama, LM Studio, other OpenAI-compatible servers | Start the server and load a model. Scan the default local addresses or enter a custom URL. |

The provider catalog also includes Antigravity, Cline, Droid, Command Code, Kiro, Devin, Qwen. For a custom tool, enter a compatible ACP launch command manually. [Browse the built-in driver catalog](../src/lib/built-in-instances.ts)

The current source can use the local WorkBuddy CLI. ZCode builds with the required runtime files have an experimental adapter. If automatic setup is unavailable, you can supply a compatible ACP command. Support for Trae personal accounts is also experimental.

A scan confirms that a tool was found. Usability depends on its version, sign-in status, model permissions and quota. Check which project data you can share before using cloud models or external MCP services.

</details>

<details>
<summary>How the chief delegates tasks and collects results</summary>

Describe your goal in ordinary language. When the chief delegates, it names the recipient, gives the task, attaches the inputs and states the acceptance criteria in separate tool fields. Each teammate gets the context it needs for its step. Results follow the assignment chain back.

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

[Connection settings](../src/components/AiConnectionHub.tsx) · [Tool discovery](../server/ai-adaptation.ts) · [Provider drivers](../server/drivers)

[Group workspace design](group-workspace.en.md)

</details>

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

## Credits

CustomBot builds on the open-source edition of OpenMausBot. Electron hosts the desktop window, and a local service manages tool processes and sessions. The Windows edition adds software discovery, tool connections, an installation wizard and in-app updates. [Upstream project](https://github.com/milind-soni/OpenMausBot)

[Apache-2.0](../LICENSE) · [Third-party notices](../NOTICE) · [Original MIT notice](upstream/LICENSE-CustomBot-original-MIT.txt)

[Guide](custombot-guide.en.md) · [Tour](showcase.en.md) · [Releases](https://github.com/jiangrui06/CustomBot/releases/latest) · [Report an issue](https://github.com/jiangrui06/CustomBot/issues)
