# CustomBot 第八阶段修复与验收

2026-12-29 · [繁體中文](custombot-phase-8-2026-12-29.zh-TW.md) · [English](custombot-phase-8-2026-12-29.en.md)

| 操作 | 数据保护和验收条件 |
| --- | --- |
| 助手创建 | 只有首次成功请求能取得回滚版本。服务端在清理前和最终删除前核对版本。重试或其他窗口已有修改时保留助手。独立会话笔记不进入共享索引，自动回滚时单独检查。配置未确认时先在助手列表中核对。模板不得覆盖独立写入的记忆。 |
| 知识编辑 | 发布回包丢失时按本次发布标识核对文档与草稿版本。手工创建按回执恢复，迟到的响应只能确认已提交的内容。继续写入需要匹配原文和文档 ID。 |
| 项目和草稿 | 同一表单重试复用项目。已有消息或设置变化时提示核对。恢复失败任务前检查共享草稿版本，保留新稿和原任务的重试入口。浏览器拒绝存储时保护范围限于本页。 |
| 推理设置 | 模型选择、推理强度、变体和重置共用连接及模型版本检查。迟到的请求应返回 409，刷新后新选择可正常保存。修改助手默认档位时，仅跟随默认模型的会话同步更新，独立会话保留原有模型和权限。 |
| 图谱和检索 | 记忆图谱在显示上限之外继续核对同名目标。图片数据在生成全文索引前遮蔽。旧库只更新相关检索字段，保留原文、历史、绑定和引用位置。 |
| 质量门禁 | 在隔离项目中运行 `node scripts/custombot-quality.mjs`。核对必测用例全名、唯一性和实际结果。单聊和群聊按宿主机配置等待自己的服务进程，限制每次健康请求的耗时。 |

## 设计取舍

沿用现有的助手生命周期、提交回执、草稿存储、模型切换检查和 SQLite FTS5。按名称去重会合并不同表单，事后清理截断的检索片段也无法可靠识别缺少前缀的图片编码。维护时应同步更新写入、旧库修复和对应测试。只参考下列标准与官方维护的文档，未复制外部代码，依赖和许可证保持不变。

2026-12-29 · [HTTP If-Match](https://www.rfc-editor.org/rfc/rfc9110.html#name-if-match) · [Stripe](https://docs.stripe.com/api/idempotent_requests) · [React](https://react.dev/learn/state-as-a-snapshot) · [Web Storage](https://html.spec.whatwg.org/multipage/webstorage.html) · [FTS5](https://www.sqlite.org/fts5.html#the_snippet_function) · [RFC 2397](https://www.rfc-editor.org/rfc/rfc2397.html)
