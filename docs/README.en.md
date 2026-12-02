# CustomBot · Different AI tools, one project chat

Connect **Codex, Hermes, DeepSeek Harness, ZCode and WorkBuddy** to a single Windows workspace. Each tool can be a bot with its own conversation. Put several bots in a project chat to share specifications, implementation work and test results.

[Download for Windows](https://github.com/jiangrui06/CustomBot/releases/latest) · [Collaboration record](showcase.en.md) · [简体中文](../README.md) · [繁體中文](README.zh-TW.md)

![The running Windows app with five AI tools listed in the sidebar](media/multi-tool-workspace.png)

*The left sidebar shows the connected tools. Miso is selected on the right. A project chat brings individual members into the same conversation.*

## How three tools shipped filtered CSV export

An operations team wanted to export just the high-priority tasks for its weekly review.

| Member | Contribution | Handoff |
| --- | --- | --- |
| WorkBuddy | Specified the columns, ordering and filter behavior; reviewed the implementation | A specification for Trae |
| Trae | Implemented CSV downloads for the current view | A working feature for DeepSeek |
| DeepSeek Harness → Trae → DeepSeek Harness | DeepSeek wrote 36 CSV tests. Windows permissions blocked its shell, so Trae ran them and returned the log for DeepSeek to check | Results for 34 board regressions and 36 CSV tests |

![Members reporting and handing off work in the project chat](media/collaboration-handoff.png)

All 70 example-project tests passed. In the browser, six sample tasks survived a reload and the filtered CSV contained exactly the three high-priority records. [Delivery screenshot](media/operations-board.png) · [Test output](media/csv-test-results.txt)

## Build your team

Open **Settings → AI → Add Bot → Auto-adapt**. Choose an installed tool, select a portable installation directory or enter a compatible CLI or API manually. Verify a reply, create the bots, then add them to a project chat with a working directory and acceptance criteria. Each tool retains its account, model, quota and approval requirements.

CustomBot builds on [OpenMausBot](https://github.com/milind-soni/OpenMausBot). The Windows edition adds local discovery, tool connections, an installation wizard and online updates. Electron handles desktop interaction, a local service manages processes and sessions, and project data is stored per user.

[Windows x64 releases](https://github.com/jiangrui06/CustomBot/releases/latest) include SHA-256 checksums. Installers are unsigned. Versions through 0.1.4 need one manual upgrade; from 0.1.5 the app can check this repository for updates.
