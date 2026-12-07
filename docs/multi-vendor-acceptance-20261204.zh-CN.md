# 多厂商真实并发、文件竞争与恢复验收

2026-12-04。CustomBot 源码/开发构建 0.1.6；Windows；Trae CN 3.4.28、Codex CLI 0.172.0（gpt-6-astra）、WorkBuddy 内置 CLI 2.176.0。本轮未修改产品源码、未打包、未更新已安装版。

## 隔离与方法

使用新 CustomBot profile，项目位于已授权的 `.local/trae-group-acceptance/project/PARALLEL-1796302816219/`。全部任务通过原生 CustomBot Electron 群聊输入；API 仅用于隔离配置和读取状态，没有向 Trae 手工粘贴任务或搬运回复。文件前缀为 `MV-1796364311827`。Codex 仅临时复制认证到隔离 home，结束删除副本并验证原文件哈希不变。WorkBuddy 使用无登录凭据的隔离 home，专门验收真实认证失败。

任务执行本地 Node 脚本，独占创建 started/done 文件。外部屏障控制测试时序，不负责文件互斥；共享计数脚本读取后延迟写回，未添加文件锁。互斥必须由现有产品项目租约及 Trae 原任务占用机制提供。

## 验收结果

| 场景 | 实际证据 | 结果 |
| --- | --- | --- |
| 不同项目真实并发 | Trae 命令 PID 29248 与 Codex 命令 PID 40152 同时存活，两个项目租约同时存在；释放屏障后各自自动回群 | 通过 |
| 同项目同文件竞争 | 同时提交请求，Codex 显示等待；Trae 完成后 Codex 才开始，计数依次 0→1→2，无丢失更新 | 通过 |
| 取消与恢复 | 原生群聊停止本轮后 Trae 命令仍存活，原任务 uncertain；Codex 等待。即使原文件完成，仍等待原生设置检查并确认 matched-result 后才执行；计数 2→3→4 | 通过 |
| 成员失败与接续 | WorkBuddy 实际返回 `Authentication required (session/new)`，未创建 started/done；同一群聊明确指定 Codex 接续，计数 4→5，失败任务未重放 | 通过 |

取消任务 ID：`a9368c1e-07e1-4749-b34f-73eac80a2b7a`。确认恢复通过原生设置 UI，不手动删锁。最终原任务占用和项目租约均为空。

先执行自动化：`project-lease-store`、`desktop-project-guard`、`group-exec`、`group-tasks`、`trae-desktop-state`、`trae-desktop-recovery`，**30 passed / 4 skipped**。4 项为 Windows 不适用的 POSIX 测试；测试进程出现已有的 exit listener `MaxListenersExceededWarning`，本轮未调查其根因。真实验收后独立复核文件顺序、计数、失败文件不存在、恢复时序及 SHA-256。

## 证据、清理与边界

证据：`.local/multi-vendor-20261204/report.json`、`artifact-verification.json`、`server.log`、`native-member-recovery.png`；预检日志 `.local/multi-vendor-20261204-preflight.log`。复现脚本 `.local/multi-vendor-20261204.mjs`，独立复核 `.local/verify-multi-vendor-20261204.mjs`。

测试 Electron、服务及本轮 Trae 已关闭；9087/9088 无监听，无 Trae 进程及 active.json；临时认证副本已删除。保留隔离数据、日志及有用产物。

Trae 首轮回复夹带了一句与本轮无关的旧技能话题；本轮没有看到对应修改证据，不能把回复文本当成已执行操作。该发现已在后续完成根因修复及 A→B→A→B 原生验收，见 [会话隔离修复](trae-context-isolation-20261204.zh-CN.md)；此处保留当时的并发验收事实。

这是 **Trae + Codex 的成功并发**，以及 **WorkBuddy 的真实失败恢复**，不是三家均登录成功并发。成员接续由用户明确指定，不声称自动故障转移。取消不等于停止原生执行。本轮未覆盖所有供应商/版本、网络断连、系统断电或长期稳定性。真实 Trae 进程异常终止与重启恢复另见 [崩溃恢复验收](trae-real-crash-20261204.zh-CN.md)。
