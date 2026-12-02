# CustomBot

**让本机的 AI 工具在同一个项目群里分工、交接和交付。**

[下载 Windows x64 安装包](https://github.com/jiangrui06/CustomBot/releases/latest) · [协作验收记录](docs/showcase.zh-CN.md) · [繁體中文](docs/README.zh-TW.md) · [English](docs/README.en.md)

CustomBot 是基于 OpenMausBot 开源版的 Windows 桌面工作台。它把已安装的 AI 工具接成独立 Bot，让需求、实现、评审和验证留在同一条项目记录里。各工具沿用各自的账号、模型和权限。

![CustomBot 项目群中的分工、交接和验收](docs/media/collaboration-handoff.png)

## 一个交付案例：运营看板的 CSV 导出

运营人员需要在周会前导出高优先级任务。下面这张图来自本地运行的项目成果：导入 6 条演示业务记录，刷新确认保留，再筛选高优先级并下载 CSV。逐条核对下载文件，3 条目标记录全部出现，其余 3 条被过滤。

![运营交付看板中的待办、进行中和已完成任务](docs/media/operations-board.png)

| 项目成员 | 在这次交付中承担的工作 |
| --- | --- |
| WorkBuddy | 编写规格，评审字段与导出规则 |
| Trae | 实现导出，运行测试并交回执行日志 |
| DeepSeek Harness | 编写边界测试，读取日志核对结果 |

DeepSeek 的本机 shell 遇到 Windows 权限限制后，将测试执行交给 Trae，再回读日志确认结果。本轮重新运行了示例项目的 **70 项测试，全部通过**，包括 34 项看板回归和 36 项 CSV 测试。[原始测试记录](docs/media/csv-test-results.txt)

## 从本机工具到可用 Bot

1. 在 **设置 → AI → 添加 Bot → 自动适配** 中查找工具。Windows 发现逻辑结合命令路径、注册表安装信息、快捷方式和已知安装目录；便携版可以指定目录。
2. 选择工具，验证回复后创建 Bot。只有桌面程序、缺少调用入口或本地模型服务尚无模型时，界面会说明原因。也支持手动填写 CLI 或兼容 API。
3. 把 Bot 加入项目群，指定工作目录、分配任务。可以在对话中查看工具活动，并通过 TXT、Markdown 和项目记忆保存交接信息。

## 工程实现

| 层次 | 职责 |
| --- | --- |
| Electron 桌面端 | 应用窗口、托盘、系统通知与安装更新 |
| 本机服务与工具适配 | 发现工具、复用提供方配置、验证回复、管理子进程与会话 |
| 项目协作与存储 | Bot、群聊、工作目录与聊天记录分别持久化，升级沿用当前用户的数据目录 |

本仓库展示 CustomBot 的 Windows 发行版和项目案例。底层桌面与协作能力来自 [OpenMausBot](https://github.com/milind-soni/OpenMausBot)。CustomBot 的适配工作集中在 Windows 工具发现、连接流程、安装向导与桌面体验。第三方名称用于标识对应工具。

## 安装与更新

从 [GitHub Releases](https://github.com/jiangrui06/CustomBot/releases/latest) 下载 Windows x64 安装包。旧版用户退出托盘程序后，沿用原安装范围和目录覆盖安装。0.1.4 及更早版本需手动升级一次；从 0.1.5 开始，应用内更新连接本仓库的 Releases。安装包尚未签名，发行页附有 SHA-256。模型登录、额度和联网要求取决于所选提供方。
