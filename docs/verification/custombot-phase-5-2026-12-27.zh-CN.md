# CustomBot 第五阶段 · Windows 版本对照与验收

2026-12-27 · 基线 `75182d8` 加本地修改 · [繁體中文](custombot-phase-5-2026-12-27.zh-TW.md) · [English](custombot-phase-5-2026-12-27.en.md)

## 哪些功能已交付

| 版本 | 状态 | 可核对的内容 |
| --- | --- | --- |
| [0.1.5 Windows x64](https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5) | 公开下载 | 发行说明列出应用内更新。本轮从安装包提取随包服务，验证创建助手、对话、知识绑定、连接和加密备份。发行标签 `09ab614` 只有文档与许可，不能证明实际构建提交。 |
| [历史 0.1.6](../release-0.1.6.zh-CN.md) | 本地构建记录 | 记录了自管 Node、连接诊断、恢复及占用管理。缺少构建提交与完整源码对应关系，未作为本轮交付凭据。 |
| 当前 0.1.6 源码 | 未发布 | 包含当前工作区修复与本页检查。未生成安装包或 ZIP，未运行安装向导、安装器覆盖升级或远程发布。 |

核验时，公开安装器 `CustomBot-0.1.5-setup.exe` 为 277,116,998 字节，SHA-256 为 `1987f7170705ec79aa182009e176d251a0a9a4a56cf4387ba5eb463b97e5c72d`。三份公开文件的摘要保存在 [版本记录](../../scripts/windows-releases.json)。

## 15 · 合并前检查

[Windows 工作流](../../.github/workflows/custombot-quality.yml) 在拉取请求、合并队列、推送到 main 及手动触发时执行。原快速推送检查不变。Windows 上安装锁定依赖后使用 Node 24 运行以下命令。

```text
node scripts/custombot-quality.mjs
node --test scripts/windows-release.node-test.mjs
```

服务测试串行运行，逐文件核对必须通过的用例。缺失、跳过关键用例、异常退出或报告损坏均会失败。GitHub 任务汇总显示失败步骤，上传测试 JSON 和摘要，保留 14 天。合并版实测 **11 个测试文件的 92 项通过，另有 44 项未被定向筛选选中。发布校验 6 项通过**。在隔离副本故意关闭接管、放宽复核、漏清归档、允许过期响应覆盖列表，四类回退全部被断言识别。首次接管冷启动超时排除在外，单独重跑命中状态断言。恢复代码后重新运行。本轮仅在本机 Windows 执行，未推送工作流或修改远端保护规则。若要强制拦截合并，仓库规则需将 `CustomBot Windows regressions` 设为必需状态检查。

群聊停止用例在联合运行中首次达到 45 秒总时限。改为使用仓库的 Windows 主机时限，保留所有步骤的原判定期限及 11 秒晚到消息观察。

## 16 · 发布与升级

- 以后明确打包时，`pnpm package:win` 使用全新输出目录，构建前后核对提交、Git 树、工作区改动摘要、锁文件和工具版本。干净候选进入 `release/windows-<版本>`，拒绝覆盖已有候选。未提交构建进入单独的 `release/local-…`，不能通过候选校验。记录包含 `release-receipt.json` 和 `SHA256SUMS.txt`。本地记录是可追溯信息，不提供签名认证。
- 在 Windows 上运行 `node scripts/windows-release.mjs verify <目录> [版本]`，默认检查当前源码版本。核对安装器产品版本、文件名、大小、SHA-512、`latest.yml` 和差分文件。新候选必须与构建源码和记录匹配。公开版本按已登记的三个 SHA-256 核对。正式发布后将三个摘要登记到版本记录，保留原始构建凭据，不复用已登记版本。历史 0.1.5 验证通过，指定 0.1.6 时拒绝。
- 升级复跑使用 `node scripts/verify-custombot-upgrade.mjs --old-server <已核验的0.1.5资源目录下的server> --desktop-web <当前预览目录> --screenshots <新截图目录>`。去掉后两个选项只做服务验收。旧服务入口会先核对摘要。脚本只在私有临时目录内生成和恢复数据。预览目录提供 Vite 生成的测试页面。
- 使用 0.1.5 正式服务生成测试数据，启动当前源码后核对助手、会话、知识、绑定和连接。两版加密备份分别恢复到空实例，错误密码未写入，正确密码恢复后重新启动。原地升级保留原连接，便携备份不导出连接凭据，恢复后使用目标实例的测试账号。三次 Electron 43.7.9 桌面验收均可继续会话和查看原文，连同初始对话共 4 次测试问答。备份相关回归 126 项通过，5 项受 Windows 文件名、大小写或数据库日志条件限制跳过。
- 使用真实应用、HTTP、SQLite 及隔离测试 CLI 和本机模型接口，无真实厂商账号或计费。只验证数据升级与恢复，未验证 Windows 安装范围、注册表和更新器替换。

## 20 · 项目目录占用

[项目回合模块](../../server/host/project-turns.ts) 统一申请、提交、完成、失败、释放和重启核对。确认未启动的任务可以释放，是否接管还需核对停止状态和资源条件。提交后证据不足则继续保护。浏览器工具申请资源时保留原回合对象，避免完成事件落到副本上。SQLite 对照实验中旧实现残留一项未确认占用，新实现残留为零且能重新申请。7 个服务用例在改动前后均通过，覆盖未启动、执行中、完成、取消、重启与未知状态。另有 60 项去重单测通过，与合并前检查有重叠。

## 设计依据

2026-12-27 核对了上游 CI、发布脚本与仓库 host 规范。沿用维护中的 [GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)、[Vitest 报告](https://vitest.dev/guide/reporters)、electron-builder、[Playwright Electron](https://playwright.dev/docs/api/class-electron)、[Node 事件](https://nodejs.org/api/events.html) 和 [SQLite 事务](https://www.sqlite.org/lang_transaction.html)。复用现有组件可以保留协议和快速检查，无需引入上游全平台发布、第二套目录锁或备份格式。工作流操作固定到具体提交，采用 MIT 许可。未新增运行依赖或复制外部实现。参照 [SLSA 构建记录](https://slsa.dev/spec/v1.2/build-provenance) 和 [GitHub 不可变发布](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases) 区分本地构建与分发依据，未启用远程证明。后续维护需同步关键用例名称、操作版本和公开文件摘要。
