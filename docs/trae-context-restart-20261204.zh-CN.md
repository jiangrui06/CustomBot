# Trae 重启、取消恢复后的会话隔离验收

2026-12-04，Windows CustomBot 源码/开发构建 0.1.6、Trae CN 3.4.28、Node 24.20.0。未打包、提交或更新已安装版，保留已有改动。

## 实机发现与修复

首轮重启隔离成功后，同会话继续执行被安全拒绝。实机 DOM 显示，Trae 完全恢复后，侧栏任务项、聊天容器、消息列表都带同一个 `data-session-id`。适配器原先查询全部带该属性的节点，误认为目标不唯一。

`server/trae-desktop-conversation.ts` 现将导航及既有任务枚举限制到侧栏任务项；不点击正文节点，也不放松唯一性检查。`server/trae-desktop-conversation.test.ts` 加入三种节点同 ID 的回归测试。修复后自动化 **4 文件 19 项通过**；`tsc -p tsconfig.server.json` 通过，然后完整重跑实机验收。

## 真实流程与结果

新隔离 profile，固定授权项目 `.local/trae-group-acceptance/project/PARALLEL-1796302816219/trae`，任务前缀 `RST-1796366158410`。全部请求从原生 CustomBot Electron 群聊发送，结果自动回群；没有手动向 Trae 粘贴任务或搬运结果。测试脚本启动即追加执行记录，随后独占创建 started/done 文件，以便发现重放。未复制供应商凭据。

1. **双端重启：通过。** A 执行一次命令并获得会话口令；关闭隔离 CustomBot，并在任务已完成、无占用时结束本轮 Trae，再重新启动。Trae PID 从 **27408** 变为 **24932**。B 使用新原生会话，返回 UNKNOWN，聊天正文没有 A 的口令；旧命令没有重放。
2. **重启后恢复 A 的正常追问：通过。** A 在新的原生会话中仅获得自己由 CustomBot 提供的历史，正确找回口令；没有 B 的任务标记，也没有再次执行旧命令。
3. **取消、重启 CustomBot、确认原任务：通过。** A 的真实 Node 命令 PID **43668** 正在等待外部屏障时，从原生群聊停止本轮。随后重启 CustomBot，Trae 和原命令仍存活，任务 `eff46687-a201-4bb3-a4d8-74674c9c507c` 保持 uncertain；恢复检查为 `unconfirmed`、不可解除。释放屏障后原命令完成，检查转为 `matched-result`，通过原生设置检查、勾选并确认解除占用；没有手工删除锁。
4. **取消恢复后的 B 隔离及防重放：通过。** B 绑定新的原生会话，仍返回 UNKNOWN；正文没有 A 的最初口令，也没有取消轮次新增的口令。最终四条命令各有且仅有一条启动记录、对应同 PID/时间的完成文件。取消的群聊轮次未被标为成功。

原生会话 ID：A 重启前 `6b125f6f8764ce17e66c9e61`；B 重启后 `6b125f9bdf2bc385d3ad6c2b`；A 恢复追问 `6b125faadf2bc385d3ad6c34`；B 取消恢复后 `6b12603edf2bc385d3ad6c43`。四者不同，符合进程重启后重新绑定的设计。

## 证据、清理与限制

`.local/trae-context-restart-20261204/` 保存 `report.json`、`verification.json`、`native-after-recovery.png`、`server.log`，以及初次拒绝的报告/日志。`.local/trae-context-restart-preflight.log` 和 `trae-context-restart-typecheck.log` 保存自动化结果。复现脚本 `.local/trae-context-restart-20261204.mjs`；独立复核 `.local/verify-trae-context-restart-20261204.mjs` 校验原生 ID、口令、取消状态、执行次数及文件 SHA-256。

首轮拒绝前仅两条命令执行，取消命令未启动；脚本当时只等待 started 文件，最终超时。该记录保留，后续已改成失败事件立即终止等待。首轮额外触发的隔离故障通知窗口已清理；复跑将隔离环境的 `OMB_CHIEF_INCIDENT_TURNS_PER_HOUR` 设为 0，避免额外通知任务干扰，不改变正式配置。

恢复后最后一轮在发送前就绪阶段等待约两分钟，随后成功；原因尚未定位，不能宣称即时恢复。诊断工具最后一次检查碰到正常验收清理关闭窗口，不计为 Trae 崩溃。最终测试 Electron、服务和本轮 Trae 均已关闭；9087/9088 无监听，无 active.json；保留有用证据。

结论仅覆盖本机本版本、正常双端重启、取消等待后重启 CustomBot，以及这四条可观测命令未重放。不能推广为任意副作用严格 exactly-once、断电、所有崩溃原因或全部供应商版本兼容。共享项目文件及供应商全局记忆仍不是安全隔离沙箱。

后续：发送就绪检查已修复并完成真实最小化窗口验收；历史事件仍不能唯一归因。见 [发送等待定位与验收](trae-send-wait-20261204.zh-CN.md)。
