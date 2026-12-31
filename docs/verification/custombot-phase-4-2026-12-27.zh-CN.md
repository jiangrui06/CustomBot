# CustomBot 第四阶段修复与验收

2026-12-27 · Windows · 基线 `75182d8` 及本地未提交修改。范围为 12 月 26 日全局审查的 09、10、11、18、19。

## 逐项结果

| 编号 | 原因与处理 | Chrome 和 Electron 的隔离验收 |
| --- | --- | --- |
| 09 | 接入把验证、保存、创建混成一次操作。现在分开报告，仅在同一进程、同一配置和最近验证仍有效时，允许在验证后 120 秒内单独重试创建。过期或凭据变化时提示重新验证及额度影响。 | 预置助手 ID 冲突，创建返回 409。移除测试冲突后重试返回 201。合计验证 1 次、新增 1 个助手。更换模型后触发新验证。 |
| 10 | 同名默认覆盖且中途报错会漏刷新。现在逐文件读取和记录，允许跳过、改名和确认覆盖。事务内校验文档 ID 与内容版本。 | 混选 8 份，新增 2、改名 1、覆盖 1、跳过 1。无效 UTF-8、超出 512 KiB、确认后另有修改的 3 份被拒绝。清单与数据库一致，只有 1 条覆盖历史，另一知识库未变。 |
| 11 | 聊天把知识引用当本地文件。现在先识别文档路径，按文档 ID 只读打开来源。用偏移和文本摘要核对引用位置。 | 使用实际检索生成的引用构造会话。聊天、侧栏和阅读器的方括号标题一致，含表情的中文长文定位正确，Esc 返回焦点。旧链接打开全文，引用处改动后不再高亮，文档或库删除后提示不可用。Chrome 另验普通文件下载内容。 |
| 18 | 旧确认只看权限兼容性。现在同时核对原连接、目标账号、计费方式、会话和默认模型的影响范围。 | 同连接切换无需额外确认。跨账号、跨提供方取消均为零写入。确认后下一条消息到达目标测试连接。完整访问保持原值，权限不兼容时经确认改为询问。 |
| 19 | 关闭逻辑和提交状态不同步。现在保存期间说明无法取消，统一拦截退出和重复提交。 | 暂留真实 409、201 响应。关闭、取消、Esc 和重复提交均无效。失败保留草稿并恢复操作，重试成功仅新增 1 个助手。 |

## 实现依据与兼容性

查阅于 2026-12-26 至 27 日。沿用仓库维护的 React 组件、现有服务和 SQLite。官方资料仅用于核对行为，未复制第三方代码，依赖版本和许可不变，无新增后台服务或数据库迁移。

- 09、19 参考 [Stripe](https://docs.stripe.com/api/idempotent_requests) 的重试语义、[React useRef](https://react.dev/reference/react/useRef) 和 [MDN disabled](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/disabled)。只保存短期验证状态，重启后失效。保存时不提供可能误导用户的后台取消按钮。
- 10 复用逐文件接口和 [SQLite](https://www.sqlite.org/lang_transaction.html) 事务，按 [TextDecoder.fatal](https://developer.mozilla.org/en-US/docs/Web/API/TextDecoder/fatal) 严格解码。收到 [HTTP 409](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/409) 同名冲突后取 `version`，只有用户确认时才携带 `overwrite: true` 和 `expectedVersion` 重发。旧客户端单发覆盖标志将收到 400，版本失效返回 409。
- 11、18 复用 [FTS5](https://www.sqlite.org/fts5.html)、现有阅读组件和确认框，参照 [MDN dialog](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog) 与 [WAI-ARIA](https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/)。无需另建索引或维护第二套权限规则。引用片段可省略，定位信息不授予访问权。

## 验收边界

合并版定向回归共 34 个测试文件，659 项通过，Windows 按既有条件跳过 1 项 Unix FIFO 测试。服务端、前端、手机协议类型检查及改动文件 lint 通过。16 个语言目录校验通过。临时预览编译器对原有两个 `::highlight` 选择器发出警告。

每轮使用独立项目、临时用户目录、配置、端口、SQLite 文件及浏览器配置。使用真实 Chrome 和 Windows Electron、CustomBot 服务、本机兼容 HTTP 测试服务与测试 CLI。未使用已有账号或用户数据，未验证外部模型的生成质量、真实扣费或其他平台。未生成分发包。
