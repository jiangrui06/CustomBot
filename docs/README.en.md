# CustomBot

**A Windows workspace where local AI tools share a project, hand off work and verify deliveries.**

[Download for Windows x64](https://github.com/jiangrui06/CustomBot/releases/latest) · [简体中文](../README.md) · [繁體中文](README.zh-TW.md)

Built on [OpenMausBot](https://github.com/milind-soni/OpenMausBot), CustomBot connects installed tools as individual bots. Each retains its own account, model and permissions.

![Project handoff in CustomBot](media/collaboration-handoff.png)

## A delivery case: filtered CSV export

An operations team needs a weekly export of high-priority work. In the running board below, we imported six sample tasks, reloaded the page, filtered by priority and downloaded the CSV. We checked each record: the file contained exactly the three high-priority tasks.

![Operations board running locally with six sample tasks](media/operations-board.png)

WorkBuddy specified and reviewed the feature. Trae implemented it and ran the tests. DeepSeek Harness wrote edge cases and checked the execution log after Windows permissions prevented its own shell from running the suite. All **70 example-project tests** passed on rerun: 34 board regressions and 36 CSV tests. [Case notes](showcase.en.md) · [Test output](media/csv-test-results.txt)

## How it works

1. Open **Settings → AI → Add Bot → Auto-adapt**. Discovery checks command paths, Windows installation records, shortcuts and known directories. You can also select a portable installation folder.
2. Pick a tool and verify a reply before creating a bot. Missing runtimes and empty local model lists are reported. Manual CLI and compatible API connections are supported.
3. Assign bots to a project chat and working directory. Tool activity, TXT/Markdown knowledge and persistent memory support handoffs.

Electron handles windows, tray, notifications and updates. The local service manages discovery, provider configuration, child processes and sessions. Bots, project workspaces and chat history persist under the user's data directory. This repository distributes the Windows edition and showcases its projects. CustomBot’s work focuses on Windows discovery, connection flows, the installer and desktop integration.

## Installation and updates

Download the Windows x64 installer from [Releases](https://github.com/jiangrui06/CustomBot/releases/latest). Quit the old app from the tray and keep its installation scope and location. Versions through 0.1.4 need one manual upgrade. From 0.1.5 the app checks this repository for updates. Installers are unsigned; release notes include SHA-256. Provider sign-in, network access and quotas still apply.
