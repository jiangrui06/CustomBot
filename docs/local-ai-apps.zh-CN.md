# 本机 AI 软件连接

2026-11-27。原因：开发预览中的 WorkBuddy、Trae 是用户配置的 customAcp 实例，引用了本机 `.local` 演示脚本；安装版不会携带这些个人配置。

设计：沿用现有 ACP 驱动、实例持久化和真实回复检查，增加本机软件入口。扫描 Windows 常见安装目录、卸载登记和正在运行的程序路径，不全盘遍历、不读取账号内容。检测只读；用户点“连接并验证”后保存连接并发送一次真实回复检查，可能消耗模型额度。缺失组件、未检测到、未验证和验证通过分别显示；提供手动可执行文件路径。已有同名连接不会被扫描覆盖。

WorkBuddy 复用安装目录中的原生运行组件与现有本机登录。适配器与打包产物一起分发，删除演示机器的绝对路径。凭据引导在 WorkBuddy 原生子进程内部完成，不向 UI 返回密钥。此接口受 WorkBuddy 版本兼容性影响。

Trae 使用官方 CLI ACP 接口。检测到 Trae 桌面不代表 CLI 已安装；当前机器缺少 CLI，显示补装和登录指引，不把旧的固定项目桌面演示冒充通用连接。只检测和配置，不自动安装第三方软件。

新建主助手默认红色；保留已存在的用户配色。此次不重新生成安装包。

依据（查阅 2026-11-27）：https://www.codebuddy.ai/docs/cli/acp 、https://docs.trae.cn/cli_agent-client-protocol 、https://docs.trae.cn/cli_get-started-with-trae-cli-2 。未引入第三方源码或新依赖；复用本仓库 ACP 和先前自行实现的本机适配代码，维护边界是原生组件版本与 ACP 协议。

验证：52 项自动化通过，前后端类型检查与构建通过。真实 WorkBuddy 一次回复检查返回 ok:true；Trae 检测为缺少 CLI，未验证真实 Trae 模型。完整桌面验收结果见后续记录。

桌面验收：隔离数据的 Electron 窗口中，实际检测 WorkBuddy 与 Trae，点击连接并获得 WorkBuddy 真实回复，重新检测正常，红色主助手与品牌图标显示正常。Trae 缺少 CLI 的说明和官方入口已确认。截图：.local/local-ai-desktop-acceptance.png；日志：.local/local-ai-desktop-test.log。测试窗口和服务已关闭，未修改用户机器人数据。
