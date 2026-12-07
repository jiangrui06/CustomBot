# 真实供应商版本切换与恢复验收

日期：2026-12-04。范围是 Windows 当前源码开发桌面，未打包、未更新 CustomBot 已安装版。沿用上一轮 124 项自动化基线；本轮认证错误修复另跑 47 项相关回归及后端类型检查。没有用模拟引擎代替以下供应商调用。

## Codex：通过

从 registry.npmjs.org 将官方 `@openai/codex@0.171.0` 安装在 `.local/real-upgrade-vendors/v171`，与本机真实 `0.172.0` 对照。保留包来源、完整性字段及两个 EXE 的 SHA-256。没有调用供应商自动更新器，也未替换正式安装；本项证明真实版本切换及旧路径失效后的应用恢复。

1. 隔离 CustomBot 原生 Electron 发现配置中的 0.171.0，并从界面发起真实模型验证：HTTP 201、verified=true。
2. 通过同一原生界面的提供方设置切换到 0.172.0，再验证：HTTP 200、verified=true、existing=true，Bot ID 和连接 ID 不变。
3. 仅暂时移走隔离安装中的旧 EXE，让旧路径真实失效。扫描保留原连接并标记 path-missing；从桌面设置修复到新版，再次真实验证成功，复用原 Bot。

三个检查都使用隔离 Codex home；仅复制授权账户的 auth.json，未复制用户项目、会话、MCP 或自定义配置。使用 gpt-6-astra 配置；结果记录证明真实回复检查通过，不声称工具开发能力通过。结束后复制的 auth.json 已移除，原 auth.json 哈希未变，隔离旧 EXE 已恢复。

## WorkBuddy：发现与恢复通过，模型成功调用受登录阻塞

实际桌面版本 `37.10.3-43`，CLI `2.176.0`。从原生设置把失效连接修复到真实已安装运行时，版本命令成功。空的隔离 home 没有登录账户，真实 ACP 调用返回 `Authentication required`，因此不能标记模型验证成功。

这暴露了现有错误分类漏掉该原生报错的问题。补齐 Authentication required、authentication_required、auth_required 的识别并回归；原生桌面复测返回 HTTP 422、reason=signed_out，显示对应登录指引，没有新增 Bot。未复制 WorkBuddy 的正式聊天数据库或迁移登录信息。

## 证据与限制

证据目录：`.local/real-vendor-upgrade-evidence/`。

- `report.json`：两版本真实模型结果；首轮 WorkBuddy 结果记录脚本误用 fetch status 属性，报告保留该脚本错误，不能把整轮标为全通过。
- `recovery-report.json`：旧路径失效、原生修复、第三次真实模型验证及凭据清理。
- `workbuddy-auth-report.json`：修复后的真实 WorkBuddy 登录失败分类与界面复测。
- `package-provenance.json`、`workbuddy-version.json`：来源、版本及哈希。
- `.local/real-vendor-auth-regression.log`、`.local/real-vendor-typecheck.log`：本轮自动化与类型检查。

未测供应商自动升级器、WorkBuddy 两个真实版本之间升级、WorkBuddy 隔离账户登录后的成功调用、Trae 新旧版本升级或慢磁盘/杀毒干扰。测试服务和窗口已退出；保留可复现的软件副本与脱敏结果。未提交、创建分支或打包。
