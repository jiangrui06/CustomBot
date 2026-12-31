# CustomBot 第七阶段修复与验收

2026-12-28 · [繁體中文](custombot-phase-7-2026-12-28.zh-TW.md) · [English](custombot-phase-7-2026-12-28.en.md)

## 操作与数据边界

| 范围 | 规则和验收 |
| --- | --- |
| 18 模型 | 读取与选择都要核对连接版本。更换连接后丢弃过期列表，写入前再变化则返回 409。手动输入目录外模型仍可用。 |
| 04 知识编辑 | 文档 ID 隔离重命名和编辑。旧保存响应只确认已提交的版本。本机所有者的编辑草稿独立保存在知识数据库中，不进入正式检索或图谱。备份数据库时也会包含草稿。 |
| 17 项目首任务 | 独立记录会话、原发送 ID 和提交内容。遇到刷新可手动重试，确认后清除。重试不替换新草稿。浏览器拒绝存储时只能保留页面内状态。 |
| 04、10、19 创建和导入 | 同一表单沿用提交标识。另开表单可主动创建同名对象。助手回执与助手共同保存。知识写入和回执在同一事务提交。导入断线后核对回执，无法确认时允许再次查询。 |
| 11、13 检索和图谱 | 以命中片段对应的原文核验位置。仅展示前 150 个节点时仍用全库名称消歧，无需读取隐藏文档正文。 |
| 14 验收 | 在裁剪前统计失败次数。每类最多 20 条，工具失败优先，仍可查看原记录。 |
| 15 检查 | 按文件和完整用例名核对唯一通过记录。工具已执行后出现协议错误应报告动作未完成。超长请求只有在确实缩小时才重发。 |

## 设计依据和维护

复用现有连接版本、发送标识、SQLite、FTS5 和 Vitest 报告。按名称去重会吞掉有意重复的操作，独立消息队列会重复已有投递责任。只参考以下官方文档的设计，没有引入第三方代码或依赖。关键用例改名时一并更新检查清单。

## 验收范围

Windows 隔离服务与临时数据库。Chrome 和 Electron 验证旧响应、连接中断、刷新、重试、引用和验收卡。使用本机回环模型服务及测试 CLI。未使用正式账号，未安装、打包、发布或变更远程仓库设置。

2026-12-28 · [React](https://react.dev/learn/preserving-and-resetting-state) · [Web Storage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) · [If-Match](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/If-Match) · [Stripe](https://docs.stripe.com/api/idempotent_requests) · [SQLite](https://www.sqlite.org/lang_transaction.html) · [FTS5](https://www.sqlite.org/fts5.html#the_snippet_function) · [Vitest](https://vitest.dev/guide/reporters.html)
