# AI 工具自动适配：调研与本机实测

日期：2026-11-30（北京时间）。本轮为需求分析、源码核对和真实调用实验，尚未实现新的统一扫描按钮，也未创建正式 Bot。

## 结论

可以实现“设置 → 自动适配 → 扫描 → 用户选择 → 验证 → 创建 Bot”，无需重新实现各厂商调度系统。复用已有驱动、ProviderRegistry、连接检查和 Bot 创建链路，补充统一发现与创建向导。支持未识别工具手工配置，但任意 GUI 软件或任意 CLI 不会因此自动变成可控 Agent：需要原生驱动、ACP 或兼容 API。

## 实测结果

2026-11-30 11:48–11:50，使用当前 CustomBot 驱动；可用项目分别完成“只回复 OK”和排序求和 JSON 两次真实模型请求。JSON 均为 sorted=[2,2,5,7]、sum=16。

| 工具 | 版本/发现情况 | 本轮结果 | 适配判断 |
|---|---|---|---|
| Codex | CLI 0.171.0-alpha.13.2，Windows Store 应用内 | 两次通过 | 复用原生 codex 驱动 |
| Hermes | 0.21.3，LocalAppData/hermes/bin | 两次通过 | 复用 hermesAgent / ACP |
| DeepSeek Harness | 0.2.2-rc.5，桌面包 resources/runtime/cli/bin/dsh.cmd | 两次通过 | 复用 deepseekAgent；需补桌面包发现规则 |
| WorkBuddy | 内置 CLI 2.176.0 | 两次通过 | 当前项目已有包装器 + customAcp；属于内部运行时集成，升级需回归 |
| Trae CLI | 0.217.0 | 版本通过，真实调用 Authentication required | 能接 ACP，但当前不能直接使用；需完成 CLI 认证后重测 |
| Trae CN 桌面 | 注册表 3.4.25，D:/Trae CN | 本轮只确认安装，未发送桌面任务 | 项目已有实验桌面适配；不得与官方 CLI 或本轮成功项混淆 |
| Claude Code | PATH、常见安装目录未找到 CLI | 未调用 | 有配置目录不等于已安装；需要指定现有 CLI 路径或安装登录 |
| Ollama | 注册表 0.40.18，11434 API 返回 200 | models=[] | 服务可访问，但当前未提供可调用模型 |
| LM Studio 默认端口 | 127.0.0.1:1234 | 连接失败 | 不能断言未安装；默认地址没有可访问服务 |
| 腾讯 CodeBuddy CN | 注册表 1.106.1 | 发现 IDE，未找到 codebuddy CLI | 官方 CodeBuddy Code 支持 ACP；本机 IDE 安装不证明该 CLI 可用 |
| Cherry Studio | 注册表 2.1.8 | 仅安装发现 | 未验证对外 Agent 接口，不能列为可调用 Bot 引擎 |
| 本地 CodeBuddy 项目应用、Codex-X | 注册表发现多个安装 | 未验证对外 Agent 接口 | 不与其底层模型/CLI 重复认定为可调用工具 |

现有发现器未找到这些内置驱动对应的 CLI：Grok、Gemini、Kimi、Droid、Cursor Agent、OpenCode、Qwen、Cline、GitHub Copilot、Command Code、Kiro、Devin、OMP、Mistral Vibe、pi、Antigravity、Muse Code。结论仅限当前 PATH 和已知目录，不是全盘未安装证明。

设置对应 31 个驱动定义，包括 9 个无 CLI 的 API 驱动和 Custom ACP。API 项包括 Grok、OpenAI-compatible、MiniMax、Mistral、Cerebras、Groq、Greenference、ModelGo、Meta Muse。它们是接入能力目录，不是已安装或已认证列表；本轮未替用户购买、登录或批量调用这些云 API。

## 可直接复用的代码

| 现有模块 | 能力 | 本次需要补的部分 |
|---|---|---|
| server/env-path.ts | augmentedPath、findCliCandidates、Windows shim 解析 | 桌面包入口、候选来源、多个版本展示和去重 |
| server/drivers/builtIn.ts | 厂商驱动目录 | 发现元数据，避免再维护一套驱动列表 |
| server/drivers/acp/core.ts、custom.ts | ACP 会话、模型、权限、事件 | 已支持工具尽量只补启动配置 |
| server/cli-probe.ts | 有时间限制的 --version 身份检查 | 不将版本检查等同模型成功 |
| server/engine-check.ts | 短真实请求、超时、错误归类 | 选择后验证、费用提示、可取消进度 |
| server/harness/registry.ts | 引擎生命周期和实例加载 | 复用，不新建调度器 |
| server/local-ai-apps.ts、src/components/LocalAiApps.tsx | 本地 WorkBuddy/Trae 扫描、连接、检查 | 目前仅两类；扩展为统一入口 |
| server/routes/instances.ts | 实例配置保存、忙碌保护、连接接口 | 批量选中结果、稳定标识、创建事务/补偿 |
| 现有 Bot 创建路径 | Bot 持久化和引擎绑定 | 成功验证后创建 Bot，并返回已有/新增/失败状态 |
| openai-compat、docs/custom-engines.md | 自定义兼容 API 与 ACP | 补普通用户可操作的手动添加向导 |

当前 local-apps POST 只创建引擎实例，检查由前端随后调用；没有自动创建 Bot。现有“导入设置”的 setup-import 主要导入 Skill/MCP 等内容，与发现可运行 AI 引擎不是同一件事。

## 推荐交互和状态

1. 设置中提供“自动适配”主入口，扫描 PATH、已知安装位置、软件注册信息、应用托管 CLI；扫描本身不发送付费模型请求，不执行未知程序，不做全盘遍历。
2. 结果列表展示名称、路径/来源、版本、接入方式、状态与下一步。区分“已发现，待验证”“需要登录”“缺少组件/模型”“验证失败”“已验证可用”“实验性”。
3. 用户勾选后才发短连接检查，提示会使用原账号额度；分别返回结果，不让一个超时阻塞其他工具。允许取消和重新检测。
4. 验证通过后选择模型与 Bot 名称，创建绑定到引擎实例的 Bot。同一路径/账号已有实例时复用；重复点击不会重复创建；部分失败逐项呈现。
5. “手动添加”提供已有厂商 CLI、通用 ACP、兼容 API 三种方式。可填写路径/参数/工作目录/环境变量或 URL/密钥/模型；完成同一套验证后创建 Bot。普通脚本/纯 GUI 标为需专用适配，不假装通用支持。

## 主要难点与设计决定

- **发现与调用分开。** DeepSeek 当前能调用却不在 PATH；桌面进程的 PATH 也可能落后于安装状态。扫描候选保留来源，明确区分未找到和不支持。
- **认证与计费。** CLI 登录、桌面个人订阅、API Key 并不互通。Trae 本轮就是“程序存在但需要认证”。沿用工具自己的登录路径，不扫描并批量复制用户密钥。
- **协议能力差异。** ACP 可统一传输，但模型列表、恢复、取消、文件/工具权限和完成事件仍不同。复用现有厂商差异处理；短文字通过不能保证编程工具、图片或长任务通过。
- **Windows 启动兼容。** exe、cmd、Node 脚本、嵌入式 Python 和 Electron 的启动方式不同；复用 resolveCliSpawn/spawnCli。需要处理路径空格、子进程树和应用升级后的路径变化。
- **创建一致性。** 引擎成功但 Bot 创建失败时提供重试和明确状态；并发创建需要真实互斥/幂等保障，不能依赖提示词。已有实例和用户配置不能被扫描覆盖。
- **GUI 是独立实验档。** 没有稳定 API/CLI 的应用不放进“直接可用”。Trae 桌面现有实验实现另行验收；不在本轮重复操控用户窗口。

采用方案：小范围适配现有上游机制，不引入新 Agent 框架。ACP Registry 可作为后续发现元数据来源，但不在每次扫描时自动下载并执行里面的程序，也不把注册表条目当本机安装证据。Registry 为 Apache-2.0，各工具许可证独立；本轮未引入其代码或依赖。

## 证据、验证边界与基线

- 原始实测：`.local/ai-adaptation-audit-20261130.json`；可重复实验脚本：`.local/ai-adaptation-audit-20261130.mjs`。
- 自动化：`pnpm exec vitest run server/local-ai-apps.test.ts server/engine-check.test.ts server/drivers/acp/custom.test.ts server/drivers/acp/deepseek.test.ts`，4 文件、68 测试通过。这些主要为隔离测试，不代替上述真实请求。
- 使用临时 CustomBot 数据目录和空任务目录，Hermes/DeepSeek 配置复制到临时引擎目录后验证，结束已删除。Codex/WorkBuddy/Trae 仍使用原生登录来源，原生程序可能保留运行日志；未修改现有项目内容、正式 Bot 或登录设置。
- 本轮没有 UI 修改，因此未做组件/浏览器/桌面界面验收；未验证多轮工具操作、取消恢复、图片、完整编程任务、macOS/Linux，也不承诺它们通过。
- CustomBot HEAD：74bcbf9976815d24aa678d556ab9cbcbf30c8dfa；大量源码为既有未跟踪文件，LICENSE 已修改。上游本地镜像 HEAD：868a4746d4a6875476501cde7114ab06ad2078d2，electron/main.mjs 有既有修改。未覆盖、提交或创建分支。
- 上游 OSS 为 Apache-2.0；enterprise 与品牌资产需按各自条款处理。本轮仅核对已有代码，无新增第三方依赖。上述基线是本地 checkout，不宣称最新远端提交。

## 官方资料（查阅于 2026-11-30）

- [上游自定义引擎](https://github.com/milind-soni/OpenMausBot/blob/main/docs/custom-engines.md)
- [DeepSeek ACP](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/acp/acp/README.md)
- [Trae CLI ACP](https://docs.trae.cn/cli_agent-client-protocol)
- [CodeBuddy Code ACP](https://www.codebuddy.ai/docs/cli/acp)
- [ACP Registry 与许可证](https://github.com/agentclientprotocol/registry/blob/main/README.md)
