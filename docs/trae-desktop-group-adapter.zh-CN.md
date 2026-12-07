# Trae 个人版群聊桌面适配（实验）

> 当前状态（2026-12-03）：已新增安全自助恢复入口，并完成 CustomBot 原生桌面群聊连续两轮真实 Trae 验收。以下为 2026-11-30 历史记录，其中“尚无自助恢复”和浏览器替代验收不再代表当前状态。详见 [最新实现与验收](reliability-20261203.zh-CN.md)。

2026-11-30。目标：由 CustomBot 群聊通过现有 Custom ACP 驱动派发任务，在本机 Trae 个人版执行并自动回传；不是人工复制任务或搬运结果。

采用现有 ACP、群聊和权限路径，使用现有 Playwright 连接仅本机回环 CDP。官方 MCP 是 Trae 调用工具的入口，不是其他软件调用 Trae 的接口；企业 CLI 也不能替代个人订阅。因此桌面方案作为实验性适配单独提供，不冒充官方个人版 API。Trae UI 更新可能破坏适配。

同一项目使用固定工作区标识并复用窗口；不同项目分开。同一 Trae 安装全局串行，已有草稿、忙碌、多个匹配窗口都拒绝发送。任务文本编码为单段并在发送前逐字核对，解决原生编辑器丢失多行内容。唯一任务标识匹配完成回复，旧回复不能被当成新任务完成。

沿用本机登录、额度及原生审批。首次工作区信任由用户确认，软件等待，不自动接受。不能自动迁移已运行但未开启协作端口的 Trae，需用户保存并退出后再连接。停止等待不等于停止 Trae 内部任务：结果不确定会保留锁，必须检查原窗口，不能直接重发。当前锁恢复仍需诊断处理，尚无自助恢复按钮，因此不能按稳定版交付。

验证证据在 .local/trae-group-acceptance。已经从真实 CustomBot 群聊触发 Trae 写入 domain.mjs 并自动返回；历史失败及修复保留在群记录。三助手交接已完成：Trae 写 domain.mjs，Hermes 写 cli.mjs 并通过群聊提及自动交接给 DeepSeek，DeepSeek 写 domain.test.mjs 与 cli.test.mjs。协调者独立运行 21 项测试全部通过，退出码 0；DeepSeek 未执行 shell，不把它的文件交付表述为亲自跑过测试。固定项目窗口连续两轮已完成：11:18:47–11:19:18 运行测试并保存 acceptance.log；11:19:42–11:20:06 核对日志并生成 reuse-round-2.json。两轮都自动回群，标记分别为 REUSE-ROUND-1 / REUSE-ROUND-2。前后均为 PID 39252、窗口 657410，协作窗口数量始终为 1。证据：.local/trae-group-acceptance/window-reuse-evidence.json。另修复确认超时后遗留草稿：只清理内容逐字一致的程序自有未发送草稿，保留用户改动及已派发的内容。自动化 33 项通过，新增草稿保护用例后状态模块 6 项全部通过，前后端类型检查通过。桌面 Electron 启动被自动审批拒绝（blocked by policy），本次使用同一服务的浏览器群聊界面触发，执行端仍为真实 Trae 桌面。没有生成安装包。

## Sources / 來源 / 来源
- Checked 2026-11-30: https://docs.trae.cn/ide_add-mcp-servers
- https://docs.trae.cn/ide_mcp-server-install-links
- https://playwright.dev/docs/api/class-browsertype#browser-type-connect-over-cdp
- Existing dependency: playwright-core 1.65.1, Apache-2.0. No new library or third-party adapter copied.
