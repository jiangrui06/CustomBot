# CustomBot 0.1.6 · Windows x64

[简体中文](release-0.1.6.zh-CN.md) · [繁體中文](release-0.1.6.zh-TW.md) · [English](release-0.1.6.en.md)

[Download for Windows x64](https://github.com/jiangrui06/CustomBot/releases/download/v0.1.6/CustomBot-0.1.6-setup.exe) · [User guide](custombot-guide.en.md)

[47s demo & screenshots](showcase.en.md) · [Watch the 47s video](https://cdn.jsdelivr.net/gh/jiangrui06/CustomBot@a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4) · [Download MP4](https://raw.githubusercontent.com/jiangrui06/CustomBot/a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4)

## What changed

- Follow replies to a message in a topic. Quote the message when you want to ask a follow-up in the original group.

- Open Group details to see assignments, replies, members and files. Jump back to the message that delivered the work.

- Browse the assistant library, recognize members by their avatars, and try the Lakeside theme. Four assistants now share the desktop icon.

- The Windows edition bundles Node.js and npm for app-managed tools. External tools retain their own environments.

## Upgrade

1. Save your work and let tasks finish. Export an encrypted backup of important data and keep its password safe.

2. Version 0.1.5 can check for updates in the app. To upgrade manually, quit from the system tray and run the installer with the same Windows account, scope and directory. You can install over the existing version.

3. Check for 0.1.6 in **About** and open an existing group. The installer refreshes default desktop and Start menu shortcuts. If a pinned taskbar icon stays stale, unpin it and pin it again.

## What we verified

We installed the public 0.1.5 release in Windows Sandbox and upgraded it in place for the current user. Before the first launch, all 47 files in the test data directory matched their original paths, sizes and SHA-256 hashes. The desktop and Start menu shortcuts showed the new icon. We reopened the original group, continued a private chat and searched the original knowledge base. New messages survived a restart. We also restored encrypted backups from both versions.

After publication, we checked for updates in 0.1.5 in a fresh Windows Sandbox. The installer downloaded by the app from GitHub matched the SHA-256 below. Version 0.1.6 launched automatically with the original assistant and settings. The default shortcuts showed the new icon.

The chat used an isolated test model. The checks did not cover all-users installs or personal taskbar pins.

## Verify the download

The installer is unsigned. Run the following command in the download directory and compare the result with the SHA-256 below and on the [release page](https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.6).

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\CustomBot-0.1.6-setup.exe
```

`d56c5b0e432bc74584e9f3643ea03d279f9e448409d8a4ca0bdcdb21e87bf6bb`

[SHA256SUMS.txt](https://github.com/jiangrui06/CustomBot/releases/download/v0.1.6/SHA256SUMS.txt) · [release-receipt.json](https://github.com/jiangrui06/CustomBot/releases/download/v0.1.6/release-receipt.json) · [0cfd6af](https://github.com/jiangrui06/CustomBot/commit/0cfd6af359f97f2453d0dbae8bfdc31d1869107a)
