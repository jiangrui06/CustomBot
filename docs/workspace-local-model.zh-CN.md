# 局域网模型与工作区布局验收

日期：2026-11-26。默认简体中文。仅更新开发预览，未生成安装器或 ZIP，未创建分支或提交。

## 决策与复用

保留 OpenMausBot 的助手、群组、模型连接、工具运行与存储实现。只调整现有 React/Tailwind 组件，没有新增框架。侧栏固定主助手，助手和项目分组滚动，顶部搜索与创建，底部模型连接、知识和设置。欢迎选项改为宽屏两列、窄屏单列；保留键盘快捷键和原有行为。

参考（查阅于当日）：[Cherry Studio](https://github.com/CherryHQ/cherry-studio) 的助手与模型分区，以及 [Open WebUI Workspace](https://docs.openwebui.com/features/workspace/) 的任务分类与创建入口。Cherry Studio 为 AGPL-3.0；这里仅参考交互，不复制代码或品牌资产，不引入其依赖。Open WebUI 仅作为官方交互文档参考。两者均有维护中的公开项目或文档，未采用第三方版本，后续维护仍沿用当前组件。

## 模型连接

已在预览配置保存“局域网 Gemma”和“本地模型助手”；已有助手模型不变。服务 http://192.168.50.231:8001/v1，自动发现 gemma-4-26B-A4B-it-uncensored-FP8-W8A16，服务报告 vLLM、上下文长度 131072。服务无鉴权；上游连接表单和驱动需要非空 key，沿用其本地服务占位方式，配置 not-required（不是密钥）。真实服务已接受。没有改造协议或降低桌面权限边界。

## 验收

- 121 个相关自动化测试通过（包括侧栏 4 项、欢迎选项 14 项）；完整 TypeScript 和前端构建通过。构建仍有已有分包大小/CSS 优化警告。
- 简体与繁体各 11922/11922 条资源覆盖，16 种语言目录校验通过。
- 真实 Chrome：搜索、创建助手/项目/知识对话框、模型连接入口、850px 窗口无横向溢出通过。
- 真实服务：直接请求返回 42；应用驱动流式会话返回“17加25等于42。”；真实 Electron 从输入框发送并收到“桌面连接成功。”。
- 工具：真实 agents_find_tool 调用成功；文件读取未通过，agents_select_computer 被权限边界拒绝，独立开发后端没有 Electron 私有授权。未绕过，也不声称具备已验收的本机文件操作。该失败路径仍有上游英文原始错误文本，模型生成的英文也不受 UI 语言切换控制。
- 当前改动未单独验收暗色主题、手机屏幕或长名称压力场景。

自动审批阻止结束旧预览并重启（blocked by policy），因此已保存新代码和构建，但现有窗口是否刷新需用户退出预览后重开 .local/Start-Preview.cmd。截图中的原版 OpenMausBot 安装未改动。证据位于 verification/custombot-0.1/workspace-*.png 和 local-model-conversation.json。
