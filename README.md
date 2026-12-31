<p align="center"><img src="electron/resources/custombot.png" width="88" height="88" alt="CustomBot" /></p>
<h1 align="center">CustomBot</h1>
<p align="center"><strong>让不同厂商的 AI 助手一起交付一个项目：一个写代码，另一个做复核，结果回到项目群。</strong></p>
<p align="center">分别和几个 AI 聊天，你得自己转述需求、来回传文件。CustomBot 把它们接进同一个 Windows 桌面应用：你在群里给主助手一个目标，它负责分工，Bot 之间直接交接文件和结果。</p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5"><img src="docs/media/release-platform.svg" width="225" height="26" alt="v0.1.5 · Windows x64" /></a></p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/download/v0.1.5/CustomBot-0.1.5-setup.exe"><img src="docs/media/download-windows-zh-CN.svg" width="260" height="56" alt="下载 Windows 版 · Windows x64 桌面安装包" /></a></p>
<p align="center"><a href="docs/media/three-bot-relay.mp4">观看三方接力实录</a> &nbsp;·&nbsp; <a href="docs/showcase.zh-CN.md">功能图解</a> &nbsp;·&nbsp; <a href="https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5">发行说明</a></p>
<p align="center"><a href="docs/verification/custombot-phase-5-2026-12-27.zh-CN.md">下载版为 0.1.5。0.1.6 是当前源码版本。查看版本差异和升级验证</a></p>
<p align="center">简体中文 · <a href="docs/README.zh-TW.md">繁體中文</a> · <a href="docs/README.en.md">English</a></p>

## 看看三个 AI 怎样交付一份能运行的代码

这次要做的是一个工单状态统计函数。Codex 写验收样例，WorkBuddy 实现，ZCode 编写边界测试。最后你在原群拿到三个文件，以及主助手复跑的结果：8 项通过、0 项失败。

[![主助手向 Codex 派单，WorkBuddy 接过样例，ZCode 编写测试，主助手回到原群交付](docs/media/three-bot-relay.webp)](docs/media/three-bot-relay.mp4)

- **00:07 主助手 → Codex。** Codex 把“每张工单只计最后一次状态”写成 7 个验收样例，把 `cases.json` 发给 WorkBuddy。
- **00:24 WorkBuddy → ZCode。** WorkBuddy 实现 `summarizeTickets`，验证 7 个样例，把实现和样例装进 ZIP 发给 ZCode。
- **00:39 ZCode → WorkBuddy。** ZCode 的原生确认中断了第一次验收。录制中调整了交付方式，由 ZCode 在回复里编写边界测试，WorkBuddy 保存并运行。
- **00:57 主助手 → 原群。** 结果沿派单链返回。主助手在同一目录复跑测试，并在原群列出文件和结果（8 项通过）。

[67 秒精剪](docs/media/three-bot-relay.mp4) · [原群连续录屏](docs/media/three-bot-room.mp4) · [7 个样例](docs/examples/ticket-status/cases.json) · [实现](docs/examples/ticket-status/tickets.mjs) · [ZCode 编写的测试](docs/examples/ticket-status/tickets.test.mjs) · [之前的双 Bot 实录](docs/media/chief-handoff.mp4)

演示在 E 盘隔离工作区录制。ZCode 使用本机账户的 GLM-5.3-Flash；演示连接使用 low 推理档，并把单次回复等待上限从 180 秒调至 600 秒。原群随后确认由 WorkBuddy 执行 ZCode 编写的测试。

## Bot 之间具体怎么交接？

用户可以一直用自然语言提需求。派单时，主助手把接收者、本次任务、所需文件和验收条件分别写入工具字段。下一位拿到完成这一步所需的上下文，结果沿派单链返回。

<details>
<summary>展开一个派单与回执示例</summary>

`coordinate_bots`

```json
{
  "bot_ids": ["复核"],
  "message": "按附件复跑工单统计测试。",
  "files": ["E:/demo/cases.json", "E:/demo/tickets.mjs", "E:/demo/tickets.test.mjs"],
  "done_when": "运行测试，用 JSON 返回 passed、failed 和 failing_cases。"
}
```

Bot 间默认用 `result`（结果）、`files`（文件）、`checks`（检查）、`gaps`（待核实项）组织交付回执。测试任务也可以指定自己的字段。下面是格式示例，实际数字要对照测试记录。

```json
{"passed": 8, "failed": 0, "failing_cases": []}
```

传文件时，接收方收到附件副本。把必要约束写清楚，长材料放在附件里，可避免每一棒都重述原始对话。

</details>

## 可以接入哪些 AI？

| 你在用什么 | 支持的工具或服务举例 | 从哪里开始 |
| --- | --- | --- |
| 编程助手 | Codex、Claude Code、GitHub Copilot CLI、Cursor Agent、Kimi Code、DeepSeek Harness、Hermes、Mistral Vibe | 在「设置 → AI」扫描本机工具，选择要接入的那一个。 |
| 桌面软件 | WorkBuddy、Trae、ZCode | 扫描可发现安装位置。能否创建 Bot 取决于该版本是否有可调用的运行时，ZCode 的版本差异见下文。 |
| 云端模型服务 | OpenAI、Anthropic、Google AI Studio、xAI、OpenRouter、Mistral、Groq、Cerebras | 在提供方设置里配置账号或 API 密钥，选择账号有权使用的模型。 |
| 本地模型与自建服务 | Ollama、LM Studio、其他兼容 OpenAI API 的服务 | 启动服务并加载模型。默认本机地址可扫描，自定义地址可手动填写。 |

提供方目录还包含 Antigravity、Cline、Droid、Command Code、Kiro、Devin、Qwen 等工具。使用自定义工具时，可以手动填写兼容的 ACP 启动命令。[查看内置驱动目录](src/lib/built-in-instances.ts)

**扫描与验证是两步。** 扫描显示这台电脑上找到的工具和服务。选中后，自动适配会发起一次真实请求，收到回复才创建 Bot。下面的案例展示了其中几种工具怎样配合。

## 从安装到第一个项目群

1. 安装桌面版，在 **设置 → AI → 添加 Bot → 自动适配** 扫描电脑。便携安装可指定目录，也可以手动填写 CLI 或兼容 API。
2. 选中工具，让它实际回复一次。验证通过后创建 Bot，沿用该工具自己的账号、模型和额度。
3. 创建项目群，选择成员和工作目录。在群里用 **@成员名** 分派第一项任务。

在群里试试这句话，把成员名换成你创建的两个 Bot。

> @开发 找到这个仓库的测试命令，附上文件路径。@复核 根据这个路径核对命令，并指出运行前要安装哪些依赖。

## 在桌面里看一次完整交接

| 发现工具 · 选择本机入口 | 团队地图 · 查看成员与引擎 |
| --- | --- |
| [![发现工具 · 选择本机入口](docs/media/tool-discovery.png)](docs/media/tool-discovery.png) | [![团队地图 · 查看成员与引擎](docs/media/team-map.png)](docs/media/team-map.png) |
| 工单修复 · 对照新旧测试结果 | 项目知识 · 保存下次要用的验收规则 |
| [![工单修复 · 对照新旧测试结果](docs/media/ticket-regression.png)](docs/media/ticket-regression.png) | [![项目知识 · 保存下次要用的验收规则](docs/media/knowledge.png)](docs/media/knowledge.png) |

[查看完整实机图解](docs/showcase.zh-CN.md)

## 一次真实的协作

> 客服把同一份工单上传了两次。请修掉重复记录，保留更新后的标题和原来的队列顺序。

1. **Codex 复现问题。** 把重复上传写成回归测试，固定合并后的标题和顺序。
2. **WorkBuddy 修改实现。** 按工单 ID 合并记录。已存在的工单更新内容，新工单追加到队尾。
3. **ZCode 补测边界。** 检查同批上传中的重复项和历史数据里已有的重复项，并验证输入数组保留原值。

协调者把群内交付的代码保存并运行。同样三条测试在旧实现上全部失败，在修复版上全部通过。 [查看修复前后的代码与测试](docs/examples/ticket-import)

## 其他项目

| 任务 | 群内分工 | 可检查的交付物 |
| --- | --- | --- |
| **CI 发布检查台** | WorkBuddy 解析状态，ZCode 判定是否放行，Codex 写 Markdown 摘要，DeepSeek Harness 提供五组输入。 | [9 项可复跑的测试](docs/examples/release-check) |
| **看板筛选与导出** | WorkBuddy 定义 CSV 规格，Trae 实现，DeepSeek Harness 编写测试并交回 Trae 执行。 | [看板源码与 70 项测试](projects/team-taskboard) |
| **仓库补货复核** | WorkBuddy 把原始订单和补货表发给 Codex。Codex 逐行核对，确认两种商品分别补 16 件和 13 件。 | [原始订单与补货表](docs/examples/warehouse) |

## 多 AI 协作架构

<p align="center"><a href="docs/media/team-handoff-zh-CN.svg"><img src="docs/media/team-handoff-zh-CN.svg" width="960" alt="主助手从项目群接收目标，向选定的 Bot 派单。不同厂商的 Bot 可交接任务、文件和中间结果，并通过各自配置的引擎与工具工作。结果沿派单链回到主助手，由主助手汇总到原群。" /></a></p>

Bot 可继续委派，也可以直接回报。每次交接保留接收方自己的引擎和工具配置。 [查看群内协调测试](server/room-coordination.e2e.test.ts) · [查看文件交接测试](server/handoff-files.e2e.test.ts)

[连接管理界面](src/components/AiConnectionHub.tsx) · [本机发现逻辑](server/ai-adaptation.ts) · [提供方驱动](server/drivers) · [群聊协作测试](server/room-coordination.e2e.test.ts)

## 从源码运行

<details>
<summary>展开开发环境、运行命令和测试</summary>

需要 Node.js 24 或更高版本和 pnpm 10.33.0。

```sh
git clone https://github.com/jiangrui06/CustomBot.git
cd CustomBot
pnpm install --frozen-lockfile
```

安装依赖后，在三个终端中各运行一条命令。保持 API 服务（8799）和开发页面（5199）运行，再启动桌面窗口。

```sh
pnpm dev:server
pnpm dev
pnpm dev:desktop
```

运行示例测试并构建前后端

```sh
pnpm exec vitest run server/desktop-agent-discovery.test.ts server/ai-adaptation.test.ts
node --test docs/examples/release-check/release.test.mjs docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
pnpm build
pnpm build:server
```

</details>

## 源码与发行

CustomBot 基于 OpenMausBot 开源版开发。Electron 提供桌面窗口，本机服务管理 AI 工具进程和会话。本项目的 Windows 适配包括软件发现、工具连接、安装向导和在线更新。 [上游项目](https://github.com/milind-soni/OpenMausBot)

演示录自 Windows 0.1.5 安装版。公开源码通过本机 CLI 接入 WorkBuddy；ZCode 桌面版可被发现，模型调用需手动配置可用的 ACP 命令。

0.1.4 及更早版本需手动覆盖升级一次。自 0.1.5 起支持应用内检查更新。安装包尚未签名，发行页提供 SHA-256。 [所有版本与校验信息](https://github.com/jiangrui06/CustomBot/releases/latest)


[Apache-2.0](LICENSE) · [第三方声明](NOTICE) · [原 MIT 声明](docs/upstream/LICENSE-CustomBot-original-MIT.txt)

## 文档与支持

[使用手册](docs/custombot-guide.zh-CN.md) · [查看完整实机图解](docs/showcase.zh-CN.md) · [版本与校验值](https://github.com/jiangrui06/CustomBot/releases/latest) · [问题反馈](https://github.com/jiangrui06/CustomBot/issues)
