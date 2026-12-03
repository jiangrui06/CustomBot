<p align="center"><img src="electron/resources/custombot.png" width="88" height="88" alt="CustomBot" /></p>
<h1 align="center">CustomBot</h1>
<p align="center"><strong>在一个 Windows 项目群里，让不同厂商的 AI 分工、交接和复核。</strong></p>
<p align="center">Codex、Claude Code 等编程助手可以和云端模型、Ollama 或 LM Studio 上的模型一起工作。</p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5"><img src="docs/media/release-platform.svg" width="225" height="26" alt="v0.1.5 · Windows x64" /></a></p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/download/v0.1.5/CustomBot-0.1.5-setup.exe"><img src="docs/media/download-windows-zh-CN.svg" width="260" height="56" alt="下载 Windows 版 · Windows x64 桌面安装包" /></a></p>
<p align="center"><a href="docs/media/chief-handoff.mp4">观看 51 秒协作实录</a> &nbsp;·&nbsp; <a href="docs/showcase.zh-CN.md">功能图解</a> &nbsp;·&nbsp; <a href="https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5">发行说明</a></p>
<p align="center">简体中文 · <a href="docs/README.zh-TW.md">繁體中文</a> · <a href="docs/README.en.md">English</a></p>

## 一次真实派单：给失败的请求加上重试退避

在「重试退避 · 开发交付」群里，用户只发了一条需求：重试间隔从 100 毫秒开始翻倍，第五次起封顶 1000 毫秒。主助手把实现交给 Codex，把独立验收交给 WorkBuddy。

[![主助手派单，Codex 交付文件，WorkBuddy 验收，主助手回到原群](docs/media/chief-handoff.webp)](docs/media/chief-handoff.mp4)

- **00:07 派单** · 主助手给两个 Bot 分别发出任务。
- **00:17 交接** · `.mjs` 不能直接作为聊天附件发送，Codex 把实现和测试装进 ZIP。WorkBuddy 运行测试，并核对收到的两个文件与工作区源码的 SHA256。
- **00:41 回到原群** · 主助手亲自运行 `node --test`，报告 **34 项通过、0 失败、0 跳过**，并给出两个交付文件。

[51 秒精剪](docs/media/chief-handoff.mp4) · [5 分 27 秒原群连续录屏](docs/media/chief-room-full.mp4) · [实现](docs/examples/retry-delay/retry-delay.mjs) · [测试](docs/examples/retry-delay/retry-delay.test.mjs) · [桌面功能导览](docs/media/walkthrough.mp4)

## 一个项目群，多种 AI 分工

你可以让 Codex 写回归测试，请另一位助手审查改动，再把验收规则存进项目知识库。每个 Bot 可以单独设置模型、指令、MCP 工具和技能。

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

<p align="center"><a href="docs/media/team-handoff-zh-CN.svg"><img src="docs/media/team-handoff-zh-CN.svg" width="850" alt="用户在项目群提出补货需求，主助手安排 WorkBuddy 计算、Codex 复核。两位 Bot 交接订单与补货表，复核结果逐级回到原项目群。" /></a></p>

图中以仓库案例说明分工和回报顺序。WorkBuddy 与 Codex 的交接有实机记录，主助手的派单和汇总按项目群协调机制绘制。 [查看交接实录](docs/showcase.zh-CN.md#核对业务交付) · [原始订单](docs/examples/warehouse/orders.csv) · [补货表](docs/examples/warehouse/restock.csv)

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
