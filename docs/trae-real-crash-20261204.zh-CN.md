# 真实 Trae 进程崩溃恢复验收

2026-12-04，北京时间约 13:52–13:56。CustomBot 源码/开发构建 0.1.6，Windows Trae CN 3.4.28，Node 24.20.0。未打包、未更新已安装版，未修改产品源码。

## 场景与隔离

从原生 CustomBot Electron 群聊派发，执行端是真实 Trae 桌面；没有人工粘贴任务或搬运回复。CustomBot 使用新隔离 profile，项目固定为 `D:\CustomBot\.local\trae-group-acceptance\project`。只创建本轮唯一前缀的脚本及文件。

开始前确认没有 Trae 进程和未确认锁。Trae 实际运行测试 Node 命令，命令独占创建 started 文件并等待 120 秒，之后才会创建 done 文件。确认 started 文件、子进程 PID、唯一测试窗口后，对该 Trae PID 执行进程树强制终止。这是**真实软件的进程异常终止故障注入**，不是模拟锁记录；不是捕获到 Trae 自发崩溃，也不等于断电或任意内部崩溃原因均已覆盖。

## 结果

1. 被终止的 Trae PID 为 **25248**。原任务 `3c1da295-c032-4c5d-8769-7dd50bf81eaa` 保留为 uncertain；群聊出现真实失败事件，没有判为成功。原命令子进程已停止，done 文件没有生成。
2. 恢复接口核查真实进程退出，返回 `desktop-exited`。关闭并重启隔离 CustomBot 后仍找到同一原任务；在原生设置中检查、勾选确认并解除占用，生成原任务恢复回执，没有修改锁文件来伪造恢复。
3. 恢复后从原生群聊连续派发两轮新任务，自动回群并生成对应 JSON 文件。两个任务 ID 不同，均不同于原任务：`8c6747ef-6328-410a-8baa-9bdee40cf7e6`、`39cf39b6-6757-4590-a1a4-d15b90926fa3`。
4. 两轮均使用新 Trae PID **19992**，同一窗口 target **E27CBCE423B90D1EA33AFCAE188DAE60**。分别核对文件内容、唯一标记及回复 ID；未将上一轮结果误作下一轮完成。原命令没有重放，原 done 文件最终仍不存在，项目租约清空。
5. 恢复前自动化 4 文件 **16 项通过**。恢复后独立执行隔离项目测试 **21 pass / 0 fail**；这是验收脚本独立执行的测试，不声称由 Trae 执行。

## 证据与清理

证据目录：`.local/trae-real-crash-20261204/`。`report.json` 为最终原生验收结果；`artifact-verification.json` 包含实际文件 SHA-256、任务/窗口/回复标识；`project-tests.log` 为 21 项测试日志；`native-dispatched.png`、`native-recovery.png`、`native-after-two-rounds.png` 为原生截图。

第一版验收脚本只匹配“结果未确认”文案，而实际错误是 `Target page, context or browser has been closed`，造成脚本等待超时。保留 `first-attempt.json` 与初次控制台日志；修正为核对失败事件及原任务锁后，承接同一任务恢复，没有重新执行被中断命令。原始技术错误的可读性仍可改善，但此次未将文案匹配超时计为产品恢复失败。

最终报告 `completed`、`appsAndServersClosed`、`ownedTraeClosed` 均为 true。只关闭本轮测试 Trae 窗口/进程、Electron 和服务；复核无 Trae 残留、9067/9068 无监听、无 active.json。保留有用证据及隔离项目产物。

结论仅覆盖本机本版本的执行中进程树异常终止、重启后确认恢复及连续两轮重新调用。不扩张为所有崩溃类型、系统断电、多厂商并发或长期稳定性通过。

后续：已在发送等待修复后补测执行中 Trae 异常退出及重启后的两轮耗时，见 [崩溃与发送等待补测](trae-live-crash-restart-20261204.zh-CN.md)。
