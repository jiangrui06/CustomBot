<p align="center"><strong>简体中文</strong> &nbsp;·&nbsp; <a href="docs/README.zh-TW.md">繁體中文</a> &nbsp;·&nbsp; <a href="docs/README.en.md">English</a></p>
<p align="center"><img src="docs/media/custombot-team.png" width="100%" alt="四位彩色助手围在一起，拿着清单、铅笔、电脑和纸飞机协作" /></p>
<h1 align="center"><img src="public/app-icon-192.png" width="36" height="36" alt="" /> CustomBot</h1>
<p align="center"><strong>把不同 AI 拉进一个项目群，一起做完一件事。</strong></p>
<p align="center">CustomBot 是一款 Windows 多助手群聊应用。让一位助手整理文件，另一位核对细节，主助手把结果带回原群。你可以随时点名追问，省去在多个聊天窗口之间转述需求、传递文件的麻烦。</p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/download/v0.1.5/CustomBot-0.1.5-setup.exe"><img src="docs/media/download-windows-zh-CN.svg" width="260" height="56" alt="下载 Windows 版 · Windows x64 v0.1.5" /></a></p>
<p align="center"><a href="docs/media/three-bot-relay.mp4">67 秒实录</a> &nbsp;·&nbsp; <a href="docs/showcase.zh-CN.md">新版图解</a> &nbsp;·&nbsp; <a href="docs/custombot-guide.zh-CN.md">使用手册</a> &nbsp;·&nbsp; <a href="https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5">版本校验</a></p>

> **Windows x64 下载版为 0.1.5**。新版群聊界面与图标目前仅在 **0.1.6 源码**中提供。 [版本对照](docs/verification/custombot-phase-5-2026-12-27.zh-CN.md)

## 谁接了任务，文件交给了谁？

假设你正在做一款周末旅行助手。首页该放路线还是地图？把讨论留在同一条消息下，等路线定下来，再请另一位助手核对行程表。

[![城市漫游设计组的群聊，左侧切换项目，右侧显示一条决定下的四条回复](docs/media/group-topic.png)](docs/showcase.zh-CN.md)

*0.1.6 源码预览 · 隔离环境的示例对话，回复由测试引擎生成。*

| 想做的事 | 在群里怎么做 |
| --- | --- |
| 让指定助手接手 | 输入 `@成员名`，写明要交付什么。没点名时，普通消息默认由项目负责人回复。 |
| 追问某个决定 | 在原消息上发起话题，点回复数看上下文。选择「在群里追问」会带上引用，消息仍发到群里。 |
| 查文件和进度 | 打开「群聊详情」，按「文件」「交接」「成员」查看附件、派单与回复、分工和私聊入口。 |
| 下次沿用同一套标准 | 把长期约定写进项目公告，把资料放进「知识与记忆」，按项目或助手分配。 |

## 建一个群，试一次交接

1. 在 **设置 → AI** 连接已有工具或模型服务。用自动适配时，先扫描，再选中工具验证回复。
2. 创建两位助手，分别取名为「规划」和「复核」。选择 **＋ → 创建项目**，加入两位成员，指定负责人。需要读写文件时再选择工作目录。
3. 先发第一条消息，拿到文件后再发第二条。两项工作有先后依赖时，分两次点名更清楚。

> **你 → @规划**　周六 10 点从湖边出发，途经码头和公园，16 点前返回。请做一张行程表。列出每站到达、停留和步行时间，留 1 小时午餐。请把 CSV 发到群里。

> **你 → @复核**　请逐行检查刚才的 CSV。找出时间重叠、漏算步行或超过 16 点的地方，标明行号和修改建议。

也可以把主助手加入项目群，直接请它安排分工并汇总。验收时打开附件，对照时间和计算过程检查结果。

## 67 秒实录，三位助手接力写一个工单统计函数

这段录屏来自 **Windows 0.1.5**。同一张工单可能多次更新，统计时只算最后一次状态。Codex 写样例，WorkBuddy 实现，ZCode 补边界测试。主助手复跑后把三个文件和结果发回原群，8 项通过。

[![主助手向 Codex 派单，WorkBuddy 接过样例，ZCode 编写测试，主助手回到原群交付](docs/media/three-bot-relay.webp)](docs/media/three-bot-relay.mp4)

[67 秒精剪](docs/media/three-bot-relay.mp4) · [原群连续录屏](docs/media/three-bot-room.mp4) · [7 个样例](docs/examples/ticket-status/cases.json) · [实现](docs/examples/ticket-status/tickets.mjs) · [ZCode 编写的测试](docs/examples/ticket-status/tickets.test.mjs) · [之前的双 Bot 实录](docs/media/chief-handoff.mp4)

<details>
<summary>展开时间点与录制条件</summary>

- **00:07 主助手 → Codex。** Codex 把“每张工单只计最后一次状态”写成 7 个验收样例，把 `cases.json` 发给 WorkBuddy。
- **00:24 WorkBuddy → ZCode。** WorkBuddy 实现 `summarizeTickets`，验证 7 个样例，把实现和样例装进 ZIP 发给 ZCode。
- **00:39 ZCode → WorkBuddy。** ZCode 的原生确认中断了第一次验收。录制中调整了交付方式，由 ZCode 在回复里编写边界测试，WorkBuddy 保存并运行。
- **00:57 主助手 → 原群。** 结果沿派单链返回。主助手在同一目录复跑测试，并在原群列出文件和结果（8 项通过）。

录制使用隔离工作区。ZCode 通过本机账号使用 GLM-5.3-Flash，推理档位为 low，单次回复超时从 180 秒调到 600 秒。

</details>

## 可以自己核对的项目

工单去重修复的三条测试在旧实现上全部失败，在新实现上全部通过。[对照实现与测试](docs/examples/ticket-import)

| 任务 | 群内分工 | 可检查的交付物 |
| --- | --- | --- |
| **CI 发布检查台** | WorkBuddy 解析状态，ZCode 判定是否放行，Codex 写 Markdown 摘要，DeepSeek Harness 提供五组输入。 | [9 项可复跑的测试](docs/examples/release-check) |
| **看板筛选与导出** | WorkBuddy 定义 CSV 规格，Trae 实现，DeepSeek Harness 编写测试并交回 Trae 执行。 | [看板源码与 70 项测试](projects/team-taskboard) |
| **仓库补货复核** | WorkBuddy 把原始订单和补货表发给 Codex。Codex 逐行核对，确认两种商品分别补 16 件和 13 件。 | [原始订单与补货表](docs/examples/warehouse) |

## 可接入的工具和模型

| 你在用什么 | 支持的工具或服务举例 | 从哪里开始 |
| --- | --- | --- |
| 编程助手 | Codex、Claude Code、GitHub Copilot CLI、Cursor Agent、Kimi Code、DeepSeek Harness、Hermes、Mistral Vibe | 在「设置 → AI」扫描本机工具，选择要接入的那一个。 |
| 桌面软件 | WorkBuddy、Trae、ZCode | 扫描可发现安装位置。能否创建 Bot 取决于该版本是否有可调用的运行时，ZCode 的版本差异见下文。 |
| 云端模型服务 | OpenAI、Anthropic、Google AI Studio、xAI、OpenRouter、Mistral、Groq、Cerebras | 在提供方设置里配置账号或 API 密钥，选择账号有权使用的模型。 |
| 本地模型与自建服务 | Ollama、LM Studio、其他兼容 OpenAI API 的服务 | 启动服务并加载模型。默认本机地址可扫描，自定义地址可手动填写。 |

提供方目录还包含 Antigravity、Cline、Droid、Command Code、Kiro、Devin、Qwen 等工具。使用自定义工具时，可以手动填写兼容的 ACP 启动命令。[查看内置驱动目录](src/lib/built-in-instances.ts)

当前源码可使用本机 WorkBuddy CLI，对包含所需运行文件的 ZCode 版本提供实验性适配。若自动适配不可用，可以手动指定兼容的 ACP 命令。Trae 个人版的接入也处于实验阶段。

扫描只说明发现了工具。能否工作还取决于版本、登录状态、模型权限和额度。使用云模型或外部 MCP 服务时，请先确认可以发送哪些项目资料。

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

<details>
<summary>多 AI 协作架构</summary>

<p align="center"><a href="docs/media/team-handoff-zh-CN.svg"><img src="docs/media/team-handoff-zh-CN.svg" width="960" alt="主助手从项目群接收目标，向选定的 Bot 派单。不同厂商的 Bot 可交接任务、文件和中间结果，并通过各自配置的引擎与工具工作。结果沿派单链回到主助手，由主助手汇总到原群。" /></a></p>

Bot 可继续委派，也可以直接回报。每次交接保留接收方自己的引擎和工具配置。 [查看群内协调测试](server/room-coordination.e2e.test.ts) · [查看文件交接测试](server/handoff-files.e2e.test.ts)

[连接管理界面](src/components/AiConnectionHub.tsx) · [本机发现逻辑](server/ai-adaptation.ts) · [提供方驱动](server/drivers) · [群聊协作测试](server/room-coordination.e2e.test.ts)


[群聊设计说明](docs/group-workspace.zh-CN.md)

</details>

## 从源码运行新版界面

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
node --test docs/examples/ticket-status/tickets.test.mjs docs/examples/release-check/release.test.mjs docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
pnpm build
pnpm build:server
```

</details>

## 下载、更新与项目来源

0.1.5 起可在应用内检查更新。0.1.4 及更早版本请先从托盘退出，在原安装范围和目录手动升级一次。公开安装包未签名，下载后请对照发行页的 SHA-256。

CustomBot 基于 OpenMausBot 开源版开发。Electron 提供桌面窗口，本机服务管理 AI 工具进程和会话。本项目的 Windows 适配包括软件发现、工具连接、安装向导和在线更新。 [上游项目](https://github.com/milind-soni/OpenMausBot)

[Apache-2.0](LICENSE) · [第三方声明](NOTICE) · [原 MIT 声明](docs/upstream/LICENSE-CustomBot-original-MIT.txt)

[使用手册](docs/custombot-guide.zh-CN.md) · [新版图解](docs/showcase.zh-CN.md) · [版本校验](https://github.com/jiangrui06/CustomBot/releases/latest) · [问题反馈](https://github.com/jiangrui06/CustomBot/issues)
