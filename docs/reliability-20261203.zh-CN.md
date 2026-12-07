# 2026-12-03 可靠性优化与验收

> 后续验收：Trae 自身进程崩溃、执行中服务异常终止和 Trae/Codex 同项目竞争已有新证据，30 分钟观察状态见 [故障与持续运行记录](fault-soak-20261203.zh-CN.md)。下文为各阶段当时的结果。

本文为当前记录；此前日期的验收报告保留历史含义。简体为默认，另有 [繁体](reliability-20261203.zh-TW.md) / [English](reliability-20261203.en.md)。

## 基线与交付范围

当前目录 D:\CustomBot，基线 HEAD `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`；上游 D:\OpenMausBot 为 `868a4746d4a6875476501cde7114ab06ad2078d2`。保留原有未提交/未跟踪内容；没有创建分支、提交、生成分发包或修改正式聊天数据。

源码及本次开发 Electron 为 **0.1.5**。注册表所指已安装程序 `E:\CustomBot\CustomBot.exe` 为 **0.1.2.0**；`release/win-unpacked` 中旧程序为 **0.1.0.0**，不能代表当前安装。应用信息新增运行来源、页面版本与构建时间；安装版未更新。

## 已实现

- 连接：发现、提供方报告登录、模型短回复验证、工具/开发验证分开。通用 ACP 配置存在不能证明登录。复用已有 Bot 时仍重新验证模型；失败不删除或重复创建 Bot，提示前往提供方设置修复。
- Trae：复用原有窗口、全局串行及唯一任务标记，新增只读检查原任务和显式确认恢复入口。活动适配器、忙碌窗口、旧结果、过期确认均不能放锁。唯一完成结果或确认原桌面进程退出后才允许确认释放；先写回执，再放锁，不重发任务。停止等待不等于停止原生执行。
- Trae 实测修复：桌面连接不能参加通用后台短回复检查，否则后台探测会占用原生全局锁。该适配器禁用后台文本能力，连接操作只配置，真实验证由明确项目任务触发；普通 ACP 不变。
- 群聊：沿用协调器、责任人/等待状态、持久化恢复与重复回传保护；项目目录租约扩展到父子目录重叠，取消和旧代释放不能破坏新租约。完成卡说明协调者完成报告不是独立文件/测试验收；没有新增调度系统或伪造产物证据。
- 知识/记忆：沿用整页阅读编辑、可收起二维图谱和回收站，统一历史入口、来源、所属助手及影响说明；资料库停用影响文档有效状态。知识保留最近 20 次内容修改，可撤回；记忆撤回增加内容哈希检查，防止覆盖后续修改。阅读文件不会发送助手消息。

## 设计依据

查阅日期 2026-12-03：[ACP prompt turn](https://agentclientprotocol.com/protocol/v1/prompt-turn)、[Playwright CDP](https://playwright.dev/docs/api/class-browsertype#browser-type-connect-over-cdp)、[SQLite transactions](https://www.sqlite.org/lang_transaction.html)。采用现有 ACP 驱动、TurnResources、KnowledgeStore 和 memory-journal；SQLite SAVEPOINT 保持内容与历史原子更新。继续使用已有 playwright-core 1.65.1（Apache-2.0），未引入新依赖或复制第三方适配器。CDP 依赖 Chromium/Trae UI，故保留实验性边界；没有采用另一套调度/消息总线或记忆系统。短同步锁用于跨进程状态变更，内容/版本检查用于拒绝陈旧恢复请求。

## 自动化与真实验收

使用 Node **24.20.0**；默认 Node 22 不满足项目 >=24 前提，不将其 SQLite 导入失败计为产品失败。前后端 TypeScript 检查、Vite 构建、修改范围 oxlint 通过。阶段测试覆盖连接、恢复、协调器、租约、知识与记忆；群聊阶段 206 项、知识阶段 51 项通过，Electron preload 3 项通过。最终集中回归 24 个文件、329 项全部通过，见 `.local/reliability-20261203/final-tests.log`，阶段数量不可相加为去重总数。不是全仓/全平台验收。

| 真实流程 | 结果及证据 |
| --- | --- |
| 原生 Electron 连接 Codex、模型复验、复用 Bot | 通过；`.local/reliability-20261203/connection/report.json` |
| 原生 Electron 群聊两轮真实 Trae | 通过；`.local/reliability-20261203/trae-final/report.json` |
| 原生知识编辑/保存/撤回、图谱收起、记忆撤回、恢复入口只读 idle 检查 | 通过；`.local/reliability-20261203/final-ui/report.json`，截图同目录 |

Trae 两轮均从 CustomBot 原生群聊输入派发，未人工粘贴给 Trae 或搬运结果。固定项目 `.local/trae-group-acceptance/project`；每轮运行 `node --test domain.test.mjs cli.test.mjs`，日志实际各 **21 pass / 0 fail**。第一轮 `native-20261203-round1.log`，第二轮 `native-20261203-round2.log` 和汇总 `native-20261203-round2.json`。两轮 PID **20276**、CDP target **CF96433D9888DDA747BD05DB01DFC7D0** 相同，匹配窗口数量均为 1。群回传标记分别 `NATIVE-20261203-ROUND1`、`NATIVE-20261203-ROUND2`，消息 ID 分别 `18984cbc-aa84-4067-9f2c-6ece1630acfd`、`5aeacc4b-34b1-424b-87b1-3256e4bedf97`。核对实际文件与日志，不只接受模型口头结论。

早期本轮后台检查占锁的失败保留于 `trae-static/latest-group.json`，修复后上述两轮通过。日志解析曾只接受 TAP `# pass` 而不识别 Node `ℹ pass`，修正验收解析后直接承接已经完成的第一轮，没有重复执行。开发 Vite 页面首次空白未归因为产品缺陷，最终使用正常源码静态构建启动原生 Electron。此前工具审批拒绝仅属历史记录，本轮未绕过审批。

## 边界与未验证项

- Trae 个人版仍为实验功能，当前本机版本成功不保证未来 UI、其他系统、其他账号。原生审批和工作区信任仍由用户处理。
- 恢复逻辑自动化覆盖唯一结果、陈旧结果、忙碌、活动适配器、重复确认等；真实界面验证了 idle 检查；随后补充完成原生任务执行期间停止等待、适配器进程异常退出后的结果确认与恢复（见下文）。未实演 Trae 自身崩溃或操作系统断电。不能承诺停止原生任务或回滚外部副作用。
- 群成员失败、中断、取消、重启、重复回传与目录竞争为自动化覆盖；未做所有厂商组合的真实并发、断电或长期稳定性验收。目录租约约束本服务派发，不能锁住外部软件自行写文件。
- 短状态变更锁若进程在临界区崩溃，可能保守阻塞，未提供盲删锁入口。旧版记忆日志缺少有效哈希时也可能拒绝撤回。
- 无独立人工视觉签收；有原生交互脚本及代理截图检查。关于对话框来源显示有组件/preload 测试，原生运行来源有实际验证。

测试使用隔离 profile；保留有效证据和复验脚本。测试 Electron/服务已结束，Trae 专用窗口在任务结束且草稿为空时关闭，见 `.local/reliability-20261203/cleanup.json`。

## 续验：真实取消、适配器异常退出与重启

2026-12-03 16:45–16:52（北京时间）补充执行，先运行恢复相关 3 个测试文件，10 项全部通过，记录 `recovery-preflight.log`。本轮没有新增产品代码、打包或修改已安装版。

证据目录：`.local/reliability-20261203/trae-recovery-live/`，主报告 `report.json`、重启报告 `restart-report.json`、清理回执 `cleanup.json`。任务均从原生 CustomBot 群聊派发，未手动向 Trae 粘贴任务。

1. **停止等待**：原生群聊点击“停止本轮”，锁从 dispatched 转为 uncertain；提前确认恢复返回 HTTP 409。Trae 继续执行原命令，等待 45 秒后独占创建 `RECOVERY-CANCEL-1796287622943.json`。检查匹配原任务 `da4a624a-9c01-4017-9515-9b1625e1c38a` 的完成结果，核对文件后在原生设置界面勾选确认并解除占用。
2. **适配器异常退出**：第二个任务派发后，仅终止本轮适配器 PID 4000，未终止 Trae。dispatched 锁保留；提前确认同样被拒绝。原生任务随后创建 `RECOVERY-CRASH-1796287723868.json`，唯一任务 `9f75e6d1-cdfd-492c-ab58-38f45e6294a4` 的结果匹配后，通过同一界面确认恢复。
3. **重启后不重放**：结束测试服务和 Electron，再用同一隔离 profile 重启原生应用。30 秒检查中，群聊历史两条原始任务均保留，working=false、busyBotId=null，无新 active.json，两个文件内容不变。

两轮 Trae 均为 PID 38652、target `C8240721A0B1E5A4ADF42A169070935F`。文件使用 `flag:'wx'` 禁止覆盖；恢复前后内容核对一致，回执均为 matched-result。取消的群任务不被改写成成功，也不会自动向群聊补发完成消息；原结果显示在恢复入口及回执中。第二轮所有功能断言通过后，截图采集超时，已单独保留为 captureError，没有重跑原任务。重启截图成功。

本次验证的是停止等待、适配器进程异常退出、**恢复完成后的正常重启**，不是运行中整个服务崩溃、Trae 自身崩溃或断电恢复。也不能据 30 秒观察宣称长期稳定性、多厂商真实并发或其他平台通过。
