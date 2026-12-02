# CustomBot · 让不同的 AI 工具在一个项目群里交付

CustomBot 是一个 Windows 桌面工作台。你可以把已经在用的 AI 工具接成独立 Bot，在同一个项目群里分工、传文件和复核结果。下面这次开发用到了 **WorkBuddy、ZCode、Codex 和 DeepSeek Harness**。

[下载 Windows x64](https://github.com/jiangrui06/CustomBot/releases/latest) · [实机操作短片](docs/media/walkthrough.mp4) · [功能图解与案例](docs/showcase.zh-CN.md) · [繁體中文](docs/README.zh-TW.md) · [English](docs/README.en.md)

## 四个工具怎样做出一个发布检查台？

一批 CI 测试全部跳过，能放行吗？这个项目要求它返回 `HOLD`。出现失败就返回 `BLOCK`，至少有一项通过且没有失败才返回 `SHIP`。

| 项目成员 | 交给下一步的内容 |
| --- | --- |
| WorkBuddy | 将原始测试状态解析成通过、失败、跳过三项计数。回归测试发现嵌套数组会被误计为成功后，修正了输入校验。 |
| ZCode | 读取计数，按上述规则给出发布决定。 |
| Codex | 将版本号、决定和三项计数写成可贴进发布记录的 Markdown。 |
| DeepSeek Harness | 交付五组端到端测试数据，覆盖空批次、全部跳过、部分失败等情况。 |

![发布检查台项目群中的校验修复与集成结果](docs/media/release-check.png)

协调者在群里分派任务，将成员回复的代码保存为模块并运行。五组业务数据和四项异常输入检查全部通过。读者可以直接复跑这些示例。[代码与测试](docs/examples/release-check)

## 从修 Bug 到交接业务文件

- **修复工单重复导入。** Codex 写复现测试，WorkBuddy 修合并逻辑，ZCode 增补同批重复和历史重复两种边界。三条测试在旧实现上全部失败，在修复后全部通过。[工单示例](docs/examples/ticket-import)
- **过滤看板并导出 CSV。** 较早的一次开发中，WorkBuddy 定规格，Trae 实现导出，DeepSeek Harness 写 CSV 测试并将执行交回 Trae。留存日志记录了 34 项看板回归和 36 项导出测试通过。[历史测试输出](docs/media/csv-test-results.txt)
- **核对仓库补货单。** WorkBuddy 读取三行订单、写出补货表，主动把两份文件发给 Codex。Codex 查回原表，确认 A 补 16 件、C 补 13 件，B 富余的 4 件留在本 SKU。[订单和交付表](docs/examples/warehouse)

![Codex 在群内向 WorkBuddy 返回逐行复核结论](docs/media/warehouse-review.png)

## 在自己的电脑上使用

打开 **设置 → AI → 添加 Bot → 自动适配**，扫描本机工具。也可以指定安装目录或手动添加。选中工具、验证回复后创建 Bot，再建项目群并选择成员与工作目录。各工具沿用自己的账号、额度与权限。

[查看工具扫描、团队地图、项目群和知识库实机截图](docs/showcase.zh-CN.md)

## 项目与发行

CustomBot 基于 [OpenMausBot](https://github.com/milind-soni/OpenMausBot) 开源版，在 Windows 上适配工具发现、CLI 与桌面连接、安装向导和在线更新。Electron 提供桌面界面，本机服务管理工具进程与会话，项目和聊天数据按用户保存。

0.1.4 及更早版本需手动覆盖升级一次，从 0.1.5 起可在应用内检查本仓库的更新。Windows 安装包尚未签名，发行页提供 SHA-256。[GitHub Releases](https://github.com/jiangrui06/CustomBot/releases/latest)

## 从源码运行

准备 **Node.js 24 或更高版本**和 **pnpm 10.33.0**。克隆仓库并安装锁定依赖。

```sh
git clone https://github.com/jiangrui06/CustomBot.git
cd CustomBot
pnpm install --frozen-lockfile
```

在仓库根目录打开三个终端，分别运行以下命令。前两个终端分别提供本机 API（8799）和开发页面（5199），保持运行后再启动桌面窗口。

```sh
pnpm dev:server
pnpm dev
pnpm dev:desktop
```

**验证与构建**

```sh
pnpm exec vitest run server/desktop-agent-discovery.test.ts server/ai-adaptation.test.ts
node --test docs/examples/release-check/release.test.mjs docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
pnpm build
pnpm build:server
```

**代码入口**

[桌面窗口与系统集成](electron) · [界面与设置](src) · [本地服务和工具适配](server) · [前后端协议](shared) · [离线看板完整示例](projects/team-taskboard)

源码版可发现 ZCode 桌面安装，模型调用需手动配置可用的 ACP 命令。WorkBuddy 使用本机 CLI 的登录能力。上方演示录自已发行的 0.1.5，公开源码未包含这两个工具的私有凭据桥接。

[Apache-2.0](LICENSE) · [许可证与第三方声明](NOTICE) · [原仓库 MIT 声明](docs/upstream/LICENSE-CustomBot-original-MIT.txt)
