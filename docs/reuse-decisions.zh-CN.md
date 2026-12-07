# 复用决策（2026-11-26）

- 基线：本地 OpenMausBot HEAD 868a474，OSS 0.1.178，Apache-2.0；保留 LICENSE / NOTICE，enterprise 未导入。原仓库本地未提交更改未带入。上游仍在开发，本版固定基线，升级需重跑回归。
- 主助手与协作：直接复用 chief-of-staff、coordinator、coordinate_bots、room sessions 和停止恢复。参考 OpenAI Agents SDK 的 manager 模式、Claude Agent Teams；不另加 Agents SDK 或 LangGraph。原因是现有调度、审批和会话恢复已经覆盖本项目需求，叠加调度器增加双重状态与维护成本。
- CLI：复用已有 Codex / Claude Code 驱动、事件协议和本机权限桥。自定义模型沿用 provider registry；不把 CLI 伪装成普通 HTTP 聊天。
- 知识：使用已有 SQLite FTS5/BM25 与中文分词辅助模块；新增薄层资料、文档及绑定表。初版文本资料不需要再引入向量数据库、embedding 服务或 RAG 框架。范围过滤只保证应用自动检索范围，不是完整访问模式下的磁盘隔离。
- 同目录互斥：扩展上游 TurnResources，以规范化真实目录作为资源键。当前保守地串行整个回合；独立目录不互锁。父子目录、外部进程与不同机器不在此互斥保证内。
- UI：复用 React、Tailwind、上游助手草稿/设置/聊天组件和 Layer；新增轻量导航与原生 dialog。按渐进披露保留常用入口，高级能力不删除。直接创建按钮是本产品与上游聊天优先设计的明确差异。
- 数据和发布：独立 .custombot 目录，无自动迁移；禁用上游更新源与遥测；保留许可证。Windows 包含上游原生依赖，未另造桌面壳。其他平台尚未验收。

参考（设计研究阶段查阅官方来源；采用模式，不复制这些框架源码）：
- [OpenAI Agents SDK agents](https://openai.github.io/openai-agents-js/guides/agents/)
- [Claude Code Agent Teams](https://code.claude.com/docs/en/agent-teams)
- [LangGraph persistence](https://docs.langchain.com/oss/javascript/langgraph/persistence)
- [NN/g progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/)
- [W3C modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)

验收方法：组件/状态测试、隔离服务端集成、真实 Codex、真实浏览器、Windows Electron 应用；证据区分模拟和真实。详见对应验收记录。
