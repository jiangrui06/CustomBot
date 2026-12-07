# Trae 原生会话隔离修复与真实验收

后续重启、取消恢复验收及侧栏节点定位补修见 [重启与取消恢复验收](trae-context-restart-20261204.zh-CN.md)。

2026-12-04；CustomBot 源码/开发构建 0.1.6，Windows Trae CN 3.4.28，Node 24.20.0。基线提交 `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`，保留原有未提交改动；未创建分支、提交、打包或更新已安装版。

## 根因与修复

旧适配器按项目复用窗口，但 ACP `session/new` 只保存项目目录，没有创建或绑定 Trae 原生会话。实机 DOM 证实不同 CustomBot 群聊的任务堆在同一 Trae 会话 `6b116863391ee2ea67376d1a` 中。唯一完成标记能防止取错旧回复，却无法阻止模型看到旧会话内容。

复用既有窗口、ACP、租约和恢复机制，增加 ACP 会话到 Trae 原生任务 ID 的绑定：首次请求通过原生“新任务”入口建立空白会话；后续请求只切回对应原生任务。发送前核对目标，发送后绑定新 ID，等待结果时持续检查会话身份。未知入口、找不到目标、非唯一输入、草稿或已有执行均拒绝派发。发送后的异常仍保留不确定任务占用，不盲目删除锁或重发。

隔离单位是 **CustomBot/ACP 会话**。同一群聊当前会话中的正常追问继续保留上下文；独立群聊不会因为使用同一项目窗口而串入历史。重启后新 ACP 会话重新建立原生任务，不猜测旧任务归属。原生任务列表若无法定位目标会安全拒绝，尚未实现虚拟列表中任意历史任务的自动查找。

修改文件：`server/trae-desktop-launch.ts`、`server/trae-desktop-conversation.ts`；新增回归测试 `server/trae-desktop-conversation.test.ts`。这是既有适配器的会话绑定修复，未引入新框架或供应商私有 API。

## 自动化及真实验收

先执行会话、任务状态、恢复测试：**3 文件 16 项通过**；`tsc -p tsconfig.server.json` 通过。

然后使用新的隔离 CustomBot profile，从原生 Electron 群聊连续发起 **A→B→A→B 四轮真实 Trae 请求**，项目仍为授权的 `.local/trae-group-acceptance/project/PARALLEL-1796302816219/trae`。A 给出随机测试口令，禁止保存到文件或记忆；B 请求判断当前上下文是否知道其他会话的口令。没有人工向 Trae 粘贴任务或搬运结果。

| 轮次 | 原生会话 ID | 结果 |
| --- | --- | --- |
| A1 | `6b125bc7451b38762cf91b0f` | 返回当前随机口令 |
| B1 | `6b125bd3451b38762cf91b16` | UNKNOWN；聊天正文不含 A 的口令 |
| A2 | 与 A1 相同 | 正确找回 A 的口令；正文不含 B 的任务标记 |
| B2 | 与 B1 相同 | UNKNOWN；仍不含 A 的口令 |

四轮均自动回群，具有不同 CustomBot turnId；Trae PID **17444**、窗口 target **93B3DB00E656CCB030128D848EB4FBD8** 保持一致。另在真实 Trae 窗口验证：草稿完整保留并拒绝切换、找不到绑定会话时拒绝、取消后不切换；三项通过。

## 证据与边界

证据目录 `.local/trae-context-20261204/`：`report.json`、`native-guards.json`、`verification.json`、`native-context-b.png`、`server.log`。自动化与类型检查日志分别为 `.local/trae-context-preflight.log`、`.local/trae-context-typecheck.log`。复现脚本 `.local/trae-context-20261204.mjs`，独立核对 `.local/verify-trae-context-20261204.mjs`。独立断言核对口令、ID、四个完成事件、同窗口和保护行为，并保存源码及证据 SHA-256。

保留初次问题记录：入口样式由“新任务/插件市场/我的站点”共用，前两次均安全拒绝未发送，后改为可见状态加准确文字；第三次验收误将侧栏任务标题算作聊天正文，修正检查范围后完整重跑。最终四轮通过后 Playwright 截图超时，另重开同一隔离 CustomBot 通过 Electron capturePage 补取截图，未重放模型任务。`capture-timeout-report.json` 保存原始超时，最终报告保留 captureWarning。

测试窗口、Trae、服务已关闭；9087/9088 无监听，无 active.json。临时认证副本已删除，原认证哈希未变；保留有用隔离产物。只清理本轮创建的临时检查脚本。

本次证明该机器/版本下的会话隔离与正常追问。共享项目文件、供应商全局规则或记忆不构成安全沙箱；本轮没有证明所有版本、语言或全部历史窗口组合均兼容。已污染的旧 CustomBot 历史不会自动删除；修复后新建独立对话可避免继续携带旧历史。
