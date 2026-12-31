# 工作区交互决策

2026-12-31

聊天、创建助手、项目和知识库共用工作区。过去侧栏只有加号，快捷键和菜单的创建行为不同。空会话的建议也没有说明点击后会做什么。这里统一创建入口，让用户在发送前检查草稿，在切换角色前确认是否替换已编辑内容。

沿用现有 Sidebar、NewBotDialog、MausAvatar、草稿存储和主题变量。默认明暗主题调整导航和层级，其他皮肤保留原配色。参考用户提供的伙伴图鉴，自绘矢量头像，已有上传图片继续优先。角色预设不切换模型和权限。项目筛选不改变成员选择，搜索失败保留本地结果。

继续维护项目内 React 组件和 CSS。整页搬用第三方界面会引入独立导航状态和资产授权问题，新增组件库也会增加主题适配成本。这次没有引入第三方代码、图片、字体或依赖。

验证时检查两种新建入口、中文输入法、清空和重试、跨会话草稿、成员选择、窄窗口与明暗主题。使用隔离配置运行 Chromium 和 Windows Electron，模型服务使用本机测试端点。

- [Microsoft · Navigation design basics](https://learn.microsoft.com/en-us/windows/apps/design/basics/navigation-basics)
- [Linear · Search](https://linear.app/docs/search)
- [W3C · Dialog (Modal) Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- [W3C · Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
