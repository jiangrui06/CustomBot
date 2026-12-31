<p align="center"><strong>简体中文</strong> &nbsp;·&nbsp; <a href="docs/README.zh-TW.md">繁體中文</a> &nbsp;·&nbsp; <a href="docs/README.en.md">English</a></p>
<p align="center"><img src="docs/media/custombot-team.png" width="100%" alt="四位彩色助手围在一起，拿着清单、铅笔、电脑和纸飞机协作" /></p>
<h1 align="center"><img src="public/app-icon-192.png" width="36" height="36" alt="" /> CustomBot</h1>
<p align="center"><strong>把你的 AI 助手拉进同一个项目群。</strong><br />让 Codex 写方案，Claude Code 挑错。<br />讨论、分工和文件都留在群里。</p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/download/v0.1.6/CustomBot-0.1.6-setup.exe"><img src="docs/media/download-windows-zh-CN.svg" width="260" height="56" alt="下载 Windows 版 · Windows x64 v0.1.6" /></a></p>
<p align="center"><a href="docs/showcase.zh-CN.md">47 秒演示</a> &nbsp;·&nbsp; <a href="docs/custombot-guide.zh-CN.md">使用手册</a> &nbsp;·&nbsp; <a href="docs/release-0.1.6.zh-CN.md">升级与校验</a></p>

<p align="center">
  <a href="docs/showcase.zh-CN.md">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/group-topic.png" />
      <img src="docs/media/group-workspace-preview.webp" width="100%" alt="城市漫游设计组的四位助手在群里分工、查看话题、引用追问并核对行程表" />
    </picture>
  </a>
</p>
<p align="center"><a href="https://cdn.jsdelivr.net/gh/jiangrui06/CustomBot@a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4">播放 47 秒视频</a> &nbsp;·&nbsp; <a href="https://raw.githubusercontent.com/jiangrui06/CustomBot/a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4">下载 MP4（1.3 MB）</a></p>
<p align="center"><em>Windows x64 · 0.1.6 实录，使用示例数据和预设回复。</em></p>

## 多助手群聊怎么用？

假设你在做旅行助手，首页先放地图还是路线？主助手提议先放「今日路线」。点开这条消息下的 **4 条回复**，就能看到两位助手的不同考虑。Codex 建议首屏保留站点、到达时间和步行距离。WorkBuddy 补充，行程已保存在本地，没网也能查时间。

- **换个人回答**　普通消息由项目负责人回复。点「在群里追问」，保留原文，再 `@ZCode` 问「手机屏幕很窄时，哪一项会被挤掉？」发送前可以编辑，发出后全群可见。
- **让主助手分工**　把主助手加入群，告诉它要交付什么。打开「群聊详情 → 交接」，对照派给每位助手的任务与回信。
- **拿到结果**　在「文件」里打开行程表，检查时间是否对得上。以后每次规划都要遵守的规则，可以写进项目公告。

## 补 25 件还是 29 件？

请两位助手算笔账。只要发两条群消息就能试，不用上传自己的文件。

1. 在 **设置 → AI** 连接已登录的工具、模型 API 或本地模型。云端请求可能消耗额度，请留意发送给服务商的内容。
2. 用侧栏 **＋** 创建「统计」和「复核」两位助手，分别私聊确认能收到回复。选择 **＋ → 创建项目**，加入两位成员，指定负责人。工作目录可以留空。
3. 在群里点名「统计」。等它回答后，引用那条回复，再点名「复核」。如果用的是现有助手，换成它们在群里的名字。

**第一条 · 算出缺口**

> @统计 三种商品的需求量和库存分别为 A 48/32、B 27/31、C 35/22。请列出每种商品的需求、库存、补货量和合计。

**第二条 · 让另一位检查算法**

> @复核 有人把总需求减去总库存，算出只要补 25 件。三种商品不能互相替代。请逐行核算，告诉我哪种算法对，差在哪里。

<details>
<summary>展开对照答案和原始表格</summary>

**应该补 29 件。** A 缺 16 件，C 缺 13 件。B 多出的 4 件不能填补另外两种商品的缺口。直接用总需求 110 减去总库存 85，会少买 4 件。

[原始订单](docs/examples/warehouse/orders.csv) · [逐行补货表](docs/examples/warehouse/restock.csv)

</details>

## 还可以一起做什么？

**修工单导入**　同一张工单导入两次，能否只保留一条、更新标题，又不打乱原来的顺序？[对照修复前后的实现和三项测试](docs/examples/ticket-import)。

**把看板导出为 CSV**　WorkBuddy 定格式，Trae 实现，DeepSeek Harness 写测试，再交给 Trae 执行。[看板源码与 70 项测试](projects/team-taskboard)

<details>
<summary>查看更多项目、分工和测试记录</summary>

| 任务 | 群内分工 | 可检查的交付物 |
| --- | --- | --- |
| **工单统计** | 按工单编号去重，只统计最后一次更新的状态。 | [样例、实现和测试](docs/examples/ticket-status) |
| **CI 发布检查台** | WorkBuddy 解析状态，ZCode 判定是否放行，Codex 写 Markdown 摘要，DeepSeek Harness 提供五组输入。 | [9 项可复跑的测试](docs/examples/release-check) |
| **仓库补货复核** | WorkBuddy 把原始订单和补货表发给 Codex。Codex 逐行核对，确认两种商品分别补 16 件和 13 件。 | [原始订单与补货表](docs/examples/warehouse) |

</details>

## 接入与开发

首次连接请看[设置指南](docs/custombot-guide.zh-CN.md)。0.1.5 用户可以在应用内检查更新。安装包尚未签名，请按[升级说明](docs/release-0.1.6.zh-CN.md)核对 SHA-256。

<details>
<summary>连接 Codex、Claude Code、WorkBuddy、模型 API 和本地服务</summary>

| 你在用什么 | 支持的工具或服务举例 | 从哪里开始 |
| --- | --- | --- |
| 编程助手 | Codex、Claude Code、GitHub Copilot CLI、Cursor Agent、Kimi Code、DeepSeek Harness、Hermes、Mistral Vibe | 在「设置 → AI」扫描本机工具，选择要接入的那一个。 |
| 桌面软件 | WorkBuddy、Trae、ZCode | 扫描可发现安装位置。能否创建 Bot 取决于该版本是否有可调用的运行时，ZCode 的版本差异见下文。 |
| 云端模型服务 | OpenAI、Anthropic、Google AI Studio、xAI、OpenRouter、Mistral、Groq、Cerebras | 在提供方设置里配置账号或 API 密钥，选择账号有权使用的模型。 |
| 本地模型与自建服务 | Ollama、LM Studio、其他兼容 OpenAI API 的服务 | 启动服务并加载模型。默认本机地址可扫描，自定义地址可手动填写。 |

提供方目录还包含 Antigravity、Cline、Droid、Command Code、Kiro、Devin、Qwen 等工具。使用自定义工具时，可以手动填写兼容的 ACP 启动命令。[查看内置驱动目录](src/lib/built-in-instances.ts)

当前源码可使用本机 WorkBuddy CLI，对包含所需运行文件的 ZCode 版本提供实验性适配。若自动适配不可用，可以手动指定兼容的 ACP 命令。Trae 个人版的接入也处于实验阶段。

扫描只说明发现了工具。能否工作还取决于版本、登录状态、模型权限和额度。使用云模型或外部 MCP 服务时，请先确认可以发送哪些项目资料。

</details>

<details>
<summary>主助手如何派单和收回结果</summary>

用户可以一直用自然语言提需求。派单时，主助手把接收者、本次任务、所需文件和验收条件分别写入工具字段。下一位拿到完成这一步所需的上下文，结果沿派单链返回。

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

[连接管理界面](src/components/AiConnectionHub.tsx) · [本机发现逻辑](server/ai-adaptation.ts) · [提供方驱动](server/drivers)

[群聊设计说明](docs/group-workspace.zh-CN.md)

</details>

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

## 项目来源

CustomBot 基于 OpenMausBot 开源版开发。Electron 提供桌面窗口，本机服务管理 AI 工具进程和会话。本项目的 Windows 适配包括软件发现、工具连接、安装向导和在线更新。 [上游项目](https://github.com/milind-soni/OpenMausBot)

[Apache-2.0](LICENSE) · [第三方声明](NOTICE) · [原 MIT 声明](docs/upstream/LICENSE-CustomBot-original-MIT.txt)

[使用手册](docs/custombot-guide.zh-CN.md) · [新版图解](docs/showcase.zh-CN.md) · [版本校验](https://github.com/jiangrui06/CustomBot/releases/latest) · [问题反馈](https://github.com/jiangrui06/CustomBot/issues)
