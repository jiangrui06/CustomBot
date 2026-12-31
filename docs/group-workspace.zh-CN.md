# 群聊工作区设计决策

2026-12-31 · CustomBot 9388c00

桌面侧栏底部的常用入口分两列排布，保留工具折叠和图标模式。群成员列表给头像固定的正方形区域，只有姓名与角色一列可以伸缩。插画在悬停时复用现有头像时钟，根据各角色眼形绘制视线和眨眼。遵循 [Windows 动效指引](https://learn.microsoft.com/en-us/windows/apps/design/signature-experiences/motion) 和 [WCAG 交互动效指引](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)，开启减少动态效果后停用这些动效。用实际指针移入、移出和窗口缩放验证，未新增运行依赖。

用户选择以项目群为入口，加入彩色头像、话题回复和可选的「湖畔夜话」主题。保留助手私聊、已有主题、自定义头像和原有权限。

复用上游 Sidebar、GroupView、群消息附件接口、引用回复和现有皮肤设置。宽屏右栏只显示一项内容，窄屏改用弹窗。未采用单独的消息库或第二套发送流程，避免草稿和权限分离。按明确的回复引用与群轮次标记聚合话题，旧消息缺少关联时保持原样。文件以消息为单位授权，文本预览限制为 64 KB。

参考 [Slack 的话题回复](https://slack.com/help/articles/115000769927-Use-threads-to-organize-discussions) 和 [Microsoft 的自适应导航](https://learn.microsoft.com/en-us/windows/apps/design/controls/navigationview)。仅参考官方维护的交互说明，沿用项目依赖与选定原稿素材，没有引入第三方实现或品牌图标。维护时需要同步桌面皮肤列表和协议字段。

验证方式为组件测试、隔离服务的引用与重读测试，以及用独立浏览器配置检查群聊、切群、附件、话题、助手库、主题切换和窄屏。示例回复由测试引擎生成。
