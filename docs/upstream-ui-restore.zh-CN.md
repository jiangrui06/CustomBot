# 恢复上游界面

2026-11-26。按用户最新要求直接复用仓库内 OpenMausBot 原版界面，不再使用自定义 WorkspaceSidebar 或 ChiefIntro。App 接回 Sidebar，OptionsCardRow 接回 HelperIntro，SetupOffer 恢复纵向选项。聊天回答、思考、工具卡片和设置沿用原组件。

新增助手沿用上游 newBot 流程；项目创建及知识库保留为原版加号菜单条目，使用同一菜单样式。原有模型配置、主助手、项目群聊、知识数据和中文默认值不变。不引入依赖或复制外部代码；来源为本仓库已有上游组件，许可证沿用 LICENSE。之前自定义侧栏设计由本次用户明确选择取代。

验证：相关组件共 122 项测试通过（首次发现新增助手偏离上游行为后已恢复并复测）；完整 TypeScript/前端构建通过。真实 Chrome 验证项目与知识弹窗、搜索及 850px 无横向溢出；真实 Electron 验证原版侧栏和新增机器人实际写入隔离资料目录。未测试本轮暗色主题和所有高级设置页。证据见 verification/custombot-0.1/upstream-ui-*.png。测试页面与 Electron 已关闭；开发构建已更新，运行中的旧页面需要 Ctrl+R 刷新。未生成安装包、未创建分支或提交。
