# CustomBot 0.1.6 · Windows x64

[简体中文](release-0.1.6.zh-CN.md) · [繁體中文](release-0.1.6.zh-TW.md) · [English](release-0.1.6.en.md)

[下载 Windows x64 安装包](https://github.com/jiangrui06/CustomBot/releases/download/v0.1.6/CustomBot-0.1.6-setup.exe) · [使用手册](custombot-guide.zh-CN.md)

[47 秒演示与图解](showcase.zh-CN.md) · [播放 47 秒视频](https://cdn.jsdelivr.net/gh/jiangrui06/CustomBot@a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4) · [下载 MP4](https://raw.githubusercontent.com/jiangrui06/CustomBot/a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4)

## 群聊里的变化

- 一条消息的相关回复可以放在同一个话题里查看。需要更多细节时，带着引用回到原群追问。

- 在群聊详情里查看交接、成员和文件，找到谁接了任务、谁回复了、交付物在哪条消息里。

- 新增助手库、角色头像和「湖畔夜话」主题。桌面图标换成四位助手。

- Windows 版为应用自管的工具内置 Node.js 和 npm。外部工具仍使用自己的环境。

## 从旧版升级

1. 保存正在做的工作并等待任务结束。重要数据建议先导出加密备份，妥善保存密码。

2. 0.1.5 可在应用内检查更新。手动升级时从系统托盘退出旧版，运行安装包，沿用原来的 Windows 用户、安装范围和目录。无需先卸载。

3. 在「关于」确认版本为 0.1.6，再打开原来的群聊。安装器会刷新默认桌面和开始菜单快捷方式。若任务栏固定图标仍旧，可取消固定后重新固定。

## 这次验证了什么

在 Windows 沙盒中，从 GitHub 的 0.1.5 安装包原地升级到本版，范围为当前用户。安装前后、首次启动前，测试数据目录中 47 个文件的路径、大小和 SHA-256 全部一致。桌面和开始菜单都显示了新图标。应用启动后可以查看原群聊、继续私聊和检索原知识库，重启后新消息仍在。新旧两版的加密备份也分别通过了恢复测试。

正式发布后，在另一套干净的 Windows 沙盒中从 0.1.5 应用内检查更新。客户端从 GitHub 下载到的安装包与本页 SHA-256 一致。安装后 0.1.6 自动启动，原助手和设置仍在，默认快捷方式显示新图标。

聊天使用隔离的测试模型。未覆盖为所有用户安装或个人固定的任务栏图标。

## 下载校验

安装包未进行代码签名。请在下载目录运行下方命令，与[发行页](https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.6)及下方 SHA-256 核对。

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\CustomBot-0.1.6-setup.exe
```

`d56c5b0e432bc74584e9f3643ea03d279f9e448409d8a4ca0bdcdb21e87bf6bb`

[SHA256SUMS.txt](https://github.com/jiangrui06/CustomBot/releases/download/v0.1.6/SHA256SUMS.txt) · [release-receipt.json](https://github.com/jiangrui06/CustomBot/releases/download/v0.1.6/release-receipt.json) · [0cfd6af](https://github.com/jiangrui06/CustomBot/commit/0cfd6af359f97f2453d0dbae8bfdc31d1869107a)
