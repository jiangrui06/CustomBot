# CustomBot · 多个 AI 软件，一个项目群

把电脑上的 **Codex、Hermes、DeepSeek Harness、ZCode、WorkBuddy** 接到同一个 Windows 工作台。每个工具都可以成为独立的 Bot：你可以在左侧点名找它，也可以把几个 Bot 加进项目群，让它们分工处理同一项交付。

[下载 Windows 版](https://github.com/jiangrui06/CustomBot/releases/latest) · [看真实协作记录](docs/showcase.zh-CN.md) · [繁體中文](docs/README.zh-TW.md) · [English](docs/README.en.md)

![CustomBot 实机界面，左侧同时列出 Hermes、DeepSeek Harness、ZCode、WorkBuddy 和 Codex](docs/media/multi-tool-workspace.png)

*看左侧成员栏。每个工具有自己的会话；右侧是当前选中的 Miso。切到项目群后，成员可以在同一段记录里领取任务、汇报和交接。*

## 三个软件怎样一起交付一个功能？

需求很具体：**运营开周会时，希望从任务看板只导出高优先级任务。** 这个项目群用 WorkBuddy、Trae 和 DeepSeek Harness 完成了从规格到验收的交接。

| 谁接手 | 做了什么 | 下一位拿到什么 |
| --- | --- | --- |
| **WorkBuddy** | 明确 CSV 字段、顺序和筛选规则，随后参与评审 | Trae 拿到可实现的规格 |
| **Trae** | 实现看板导出，让下载内容跟随当前筛选 | DeepSeek 拿到可测试的功能 |
| **DeepSeek Harness → Trae → DeepSeek Harness** | DeepSeek 编写 36 项 CSV 测试。本机 shell 遇到 Windows 权限限制后，交给 Trae 执行，再读回日志核对 | 项目群拿到 34 项看板回归和 36 项 CSV 测试的结果 |

![真实项目群里不同软件汇报工作和交接结果](docs/media/collaboration-handoff.png)

**交付验证。** 浏览器中导入 6 条示例业务记录，刷新后仍然保留。筛选高优先级后，下载的 CSV 正好包含对应的 3 条。示例项目的 70 项自动化测试全部通过。[看交付成果截图](docs/media/operations-board.png) · [看测试输出](docs/media/csv-test-results.txt)

## 自己组一个 AI 项目组

1. 在 **设置 → AI → 添加 Bot → 自动适配** 找到已安装的工具。便携版可以指定文件夹，也可以手动填写 CLI 或兼容 API。
2. 验证工具能够回复，再创建 Bot。不同工具沿用各自的账号、模型、额度和权限。
3. 创建项目群，选好成员和工作目录，写清楚任务与验收条件。规格、文件和测试日志让下一位成员能接着做；原生工具需要审批时，仍由人确认。

## 项目实现与发行

CustomBot 基于 [OpenMausBot](https://github.com/milind-soni/OpenMausBot) 开源版。本项目在其协作能力上适配了 Windows 软件发现、CLI 与桌面工具连接、安装向导和在线更新。Electron 负责桌面交互；本机服务管理工具进程和会话；Bot、项目与聊天数据按用户保存。

从 [GitHub Releases](https://github.com/jiangrui06/CustomBot/releases/latest) 下载 Windows x64 安装包。0.1.4 及更早版本需手动覆盖升级一次，自 0.1.5 起支持在应用内检查本仓库的更新。安装包尚未签名，发行页提供 SHA-256。
