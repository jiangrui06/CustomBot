# 2026-12-03 故障、并发与持续运行验收

[繁體中文](fault-soak-20261203.zh-TW.md) / [English](fault-soak-20261203.en.md)。此记录补充 [可靠性优化验收](reliability-20261203.zh-CN.md)，后续结论优先于旧报告的未验证列表。

## 范围与环境

在当前 D:\CustomBot 源码开发 Electron 0.1.5 中执行，隔离 profile 位于 `.local/reliability-20261203/fault-and-soak/data`；固定测试项目为 `.local/trae-group-acceptance/project`。没有改动正式聊天、创建分支、提交、生成安装包或更新已安装程序。本轮以补充真实验收为主，未更改产品代码。

用户选择 30 分钟观察，不操作整机电源。故障前相关自动化 3 个文件、140 项通过，见 `.local/reliability-20261203/fault-preflight.log`。

## 已完成的真实故障与并发

1. **Trae 自身崩溃**：启动前确认无已有 Trae 进程。原生群聊派发测试任务，确认只有本轮项目窗口后，强制结束本轮 Trae 进程树。任务 `7898a739-557f-468d-b8a8-f31e75100477` 保留未确认状态，检查确认桌面已退出（desktop-exited），通过原生恢复界面明确确认解除。预期结果文件没有生成，因此不宣称原任务成功，也没有重派任务。
2. **执行中服务异常终止**：原生任务 `25e8a64c-e1cb-409d-91a1-7d3cfc7f9ec8` 派发后，强制结束本轮适配器和隔离服务，保留 Trae。重启相同 profile 后仍为原任务、原 revision，未自动生成新任务；原生执行随后生成独占创建的结果文件。识别唯一结果（matched-result），核对文件后通过原生界面恢复。
3. **同项目多厂商竞争**：原生桌面向 Trae 和 Codex 两个群聊提交同一目录写入任务。Codex 收到真实的“等待其他成员完成当前项目文件操作”状态。文件 `concurrency-1796288258741.jsonl` 包含恰好四条记录：Trae start/end、Codex start/end，后者开始时间晚于前者结束。请求并发、同目录执行串行，证明的是此组合的目录租约保护，不是任意厂商/任意进程的文件锁。

故障证据：`.local/reliability-20261203/fault-and-soak/fault-report.json`。并发及持续观察证据：同目录 `soak-report.json`。`messages.db`、`runtime.db`、`bursts.db`、`custombot-knowledge.db` 的只读 `PRAGMA quick_check` 均为 ok，见 `database-check.json`。

## 持续观察

北京时间 16:58:54 开始，目标 30 分钟。每约 10 秒检查服务健康、群状态及文件内容，每约 5 分钟交替发起 Codex / Trae 的真实只读任务。模型调用期间同一脚本等待回传，健康采样并非严格连续的固定频率。以 `soak-report.json` 的 finishedAt、elapsedMs、samples 和 heartbeats 判断最终结果；尚无 finishedAt 时仅代表运行中，不能宣称通过。

**最终通过**：17:28:57 结束，实际 1,802,986 毫秒（约 30 分 3 秒）。171 次健康采样、5 次真实模型检查成功（Codex 3 次、Trae 2 次），均核对 turnTerminal=true、turnSucceeded=true。服务健康及群状态读取合计中位数 8 ms、P95 12 ms、最大 14 ms；这些是本机 HTTP 采样耗时，不是模型响应延迟。公共文件保持不变，没有遗留 active.json。

第 10、20 分钟 Trae 检查同为 PID 23584、target `031B25366DCF3F4D7F1CDB4277D7363B`，项目窗口数量为 1。起始、中途、结束前的进程资源快照分别保留，不据短时采样宣称无长期泄漏。结束后四个数据库再次检查均为 ok。最终汇总 `final-summary.json`，窗口证据 `native-heartbeat2.json` / `native-heartbeat4.json`，清理回执 `cleanup.json`。本轮服务、所属子进程与 Electron 已结束，Trae 专用窗口确认无活动任务及草稿后关闭。

## 边界

进程异常终止不等于整机断电：没有验证磁盘缓存丢失、文件系统损坏、UPS 或真实硬件掉电。30 分钟也不能证明多日运行稳定性。只测试本机 Windows、当前 Trae 与 Codex 的组合，不推广到全部厂商或平台。测试模型沿用真实本机登录和额度。恢复没有回滚外部副作用；窗口关闭前检查没有活动任务和用户草稿。
