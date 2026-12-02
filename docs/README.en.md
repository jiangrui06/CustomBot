# CustomBot · Bring different AI tools into one project chat

CustomBot is a Windows desktop workspace. Connect the AI tools you already use as individual bots, give them a shared project, and let them exchange files and review each other’s work. **WorkBuddy, ZCode, Codex and DeepSeek Harness** contributed to the release checker below.

[Windows x64 download](https://github.com/jiangrui06/CustomBot/releases/latest) · [Desktop recording](media/walkthrough.mp4) · [Feature gallery and case studies](showcase.en.md) · [简体中文](../README.md) · [繁體中文](README.zh-TW.md)

## How four tools built a release checker

Should a batch of entirely skipped CI tests ship? This project returns `HOLD`. Any failure yields `BLOCK`. At least one pass and no failures yields `SHIP`.

| Contributor | Deliverable |
| --- | --- |
| WorkBuddy | Counted passed, failed and skipped tests. Fixed input validation when a regression test caught a nested array being counted as a pass. |
| ZCode | Turned those counts into a release decision. |
| Codex | Rendered the version, decision and three counts as a Markdown release note. |
| DeepSeek Harness | Supplied five end-to-end fixtures, including an empty batch, all skipped and mixed failures. |

![Input validation fix and integration results in the release project chat](media/release-check.png)

The coordinator assigned the tasks in chat, saved the returned code as modules and ran the suite. All five scenarios and four invalid-input checks passed. [Runnable code and tests](examples/release-check)

## From a regression to a file handoff

- **Duplicate ticket imports.** Codex wrote the reproduction, WorkBuddy fixed the merge, and ZCode added two edge cases for duplicates in incoming and historical data. All three tests failed against the original implementation and passed against the fix. [Ticket example](examples/ticket-import)
- **Filtered CSV export.** In an earlier project WorkBuddy specified the export, Trae implemented it, and DeepSeek Harness wrote the CSV tests and handed execution back to Trae. The saved run records 34 board tests and 36 export tests passing. [Historical test output](media/csv-test-results.txt)
- **Warehouse restocking.** WorkBuddy read three order lines, wrote a restock sheet and sent both files to Codex. Codex checked the source rows and confirmed 16 units for A and 13 for C. The four surplus units of B stay with that SKU. [Input and delivery](examples/warehouse)

![Codex returns its row-by-row review to WorkBuddy](media/warehouse-review.png)

## Use your own tools

Open **Settings → AI → Add Bot → Auto-adapt**. Scan the computer, select an install directory or add a tool manually. Verify a reply, create the bot, then choose members and a working directory for the project chat. Each tool uses its own account, quota and permissions.

[See discovery, the team map, project chat and knowledge library](showcase.en.md)

## Project and releases

CustomBot builds on the open-source edition of [OpenMausBot](https://github.com/milind-soni/OpenMausBot), with Windows tool discovery, CLI and desktop connections, an installation wizard and online updates. Electron hosts the UI, a local service manages processes and sessions, and projects and chats are stored per user.

Versions through 0.1.4 require one manual upgrade. From 0.1.5 the app can check this repository for updates. Windows installers are unsigned and releases include SHA-256 checksums. [GitHub Releases](https://github.com/jiangrui06/CustomBot/releases/latest)

## Run from source

Install **Node.js 24 or later** and **pnpm 10.33.0**, then clone the repository and install its locked dependencies.

```sh
git clone https://github.com/jiangrui06/CustomBot.git
cd CustomBot
pnpm install --frozen-lockfile
```

Open three terminals at the repository root and run one command in each. Keep the local API (port 8799) and the UI dev server (port 5199) running while using the desktop shell.

```sh
pnpm dev:server
pnpm dev
pnpm dev:desktop
```

**Validate and build**

```sh
pnpm exec vitest run server/desktop-agent-discovery.test.ts server/ai-adaptation.test.ts
node --test docs/examples/release-check/release.test.mjs docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
pnpm build
pnpm build:server
```

**Source map**

[Desktop shell and OS integration](../electron) · [UI and settings](../src) · [Local services and tool adapters](../server) · [Shared protocol](../shared) · [Complete offline task board example](../projects/team-taskboard)

The source edition detects ZCode desktop installations. To call a model, supply a working ACP command manually. WorkBuddy relies on its installed CLI for sign-in. The demo above was recorded on the released 0.1.5 desktop app. Its private credential bridges for those two tools are excluded from the public source.

[Apache-2.0](../LICENSE) · [Licensing and third-party notices](../NOTICE) · [Original repository MIT notice](../docs/upstream/LICENSE-CustomBot-original-MIT.txt)
