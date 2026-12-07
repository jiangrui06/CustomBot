# 公告测试与新工具复验

日期：2026-11-30。本记录更新此前自动适配验收中的公告失败状态。

## 公告修复

原 34 项失败不是 34 个独立的运行故障：多数测试仍硬编码 MausBot/OpenMausBot 品牌，而当前文案已是 CustomBot；部分测试依赖 Boat 推广的可变全局状态，首次运行与前一个测试运行后结果不同；还有断言继续要求已删除的 Grok 迁移引导优先出现。

修正 `AppNotices.test.ts` 中的品牌、优先级与隔离前提，显式开启测试所需的推广 fixture，并在测试前后恢复 CustomBot 默认禁用状态；增加默认禁用且不产生推广事件的回归检查。实际 Boat 邮件协议保留原提供方字符串，没有改成 CustomBot 活动。扩展回归还修正 `announcement-history.test.ts` 对禁用活动“仍有效”的过期断言。未恢复旧弹窗、未启用被禁用的推广，也未跳过失败用例。

## 验证

- 13 文件、252 项测试全部通过，其中 AppNotices 为 119/119；包含公告队列、历史、远程公告、对话框和自动适配回归。
- 前后端 TypeScript 与本次修改范围 lint 通过。此次只改测试，无产品资源变更，不重复生成发布资源。
- 真实 Windows Electron：首次启动无 Grok 迁移弹窗；自动适配 Codex、手动 WorkBuddy 真实模型验证与创建通过，重复提交复用通过。兼容 API 仍使用本地模拟模型，只证明 UI/HTTP 路径。
- 独立公告桌面验收检查真实公告展示、点击“暂时不用”、保存关闭状态、刷新后不重复显示；结果见 `.local/ai-adaptation-acceptance/notices-desktop-report.json`。
- 未执行全仓所有测试、macOS/Linux 或所有云公告的真实账号场景。未生成安装包、未提交或创建分支。

## 新下载工具的识别结果

| 工具 | 本机证据 | 当前自动适配结果 |
|---|---|---|
| Kimi Code 1.5.1 | `E:/Kimi Code` 桌面安装与运行进程；已核对桌面包版本 | 未列入扫描结果。PATH 和既有已知路径未找到独立 Kimi CLI，不能仅凭桌面安装创建 Bot |
| ZCode 4.0.0 | `E:/ZCode`；内置 `resources/glm/zcode.cjs --help` 成功，CLI 版本 0.18.0 | 未列入扫描结果。内置 CLI 暴露 ZCode Protocol app-server；当前项目没有此协议驱动，不能当通用 ACP 接入 |
| Kimi 桌面旧登记 | 注册表仍指向 LocalAppData/Programs/kimi-desktop/Kimi.exe，但文件不存在 | 不作为已安装可调用工具；不是此次新安装的可靠证据 |

现有生产扫描返回 Codex、Hermes、DeepSeek Harness、WorkBuddy、Trae，以及无模型的 Ollama。扫描结果不等于真实调用通过；本轮没有重新调用 DeepSeek、Hermes、Trae，也没有替用户安装 Kimi CLI 或实现 ZCode 驱动。

官方 [Kimi CLI 文档](https://www.kimi.com/code/docs/en/kimi-code-cli/reference/kimi-command)说明其 ACP 模式；桌面与 CLI 是不同安装入口。ZCode 的结论来自本机当前版本帮助输出，不推断未来版本能力。查阅日期同本文。

证据：`.local/ai-adaptation-acceptance/final-recheck-tests.json`、`report.json`、`new-tools-scan.json`、桌面截图。临时验收使用独立数据目录，结束清理自建进程、窗口和数据，保留复验脚本和报告；没有修改用户正式 Bot 或原有软件。
