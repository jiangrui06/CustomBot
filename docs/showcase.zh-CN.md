# CustomBot · 项目群使用图解

[项目首页](../README.md) · [使用手册](custombot-guide.zh-CN.md) · [繁體中文](showcase.zh-TW.md) · [English](showcase.en.md)

点开群里的「今日路线」，看看四条回复如何围绕同一个决定展开，再回到群里追问，最后核对交付的文件。下方是完整的 47 秒循环演示。想暂停或拖动进度，可以打开视频。

[播放 47 秒视频](https://cdn.jsdelivr.net/gh/jiangrui06/CustomBot@a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4) · [下载 MP4（1.3 MB）](https://raw.githubusercontent.com/jiangrui06/CustomBot/a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4) · [直接看截图](#把合适的助手拉进群)

<p align="center">
  <a href="https://cdn.jsdelivr.net/gh/jiangrui06/CustomBot@a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="media/group-topic.png" />
      <img src="media/group-workspace-full.webp" width="100%" alt="完整演示。主助手和三位成员讨论旅行应用的首页，随后打开行程表和景点清单" />
    </picture>
  </a>
</p>

**00:00** 认识成员　·　**00:08** 核对交接　·　**00:13** 展开话题　·　**00:23** 在群里追问　·　**00:37** 查看附件

*这段录屏和下方截图使用 0.1.6 桌面界面、隔离工作区和示例数据，助手回复由测试引擎提供。*

## 把合适的助手拉进群

在桌面端打开「助手库」，按姓名或角色搜索。可以先私聊确认各自擅长的工作，再创建项目群、指定负责人。示例中的 Codex 负责实现，WorkBuddy 分析数据，ZCode 测试与审查。

![助手库中四张卡片展示头像、名字和角色](media/group-crew.png)

## 从一条决定继续讨论

群里同时在聊路线、地图和窄屏显示。点「4 条回复」，右侧只看与首页方案相关的对话。选择「在群里追问」会回到群输入框，发送之前还能改问题。

![主聊天中展示行程表和景点清单，右边是首页方案的四条回复](media/group-topic.png)

## 核对谁拿到了任务

打开「群聊详情 → 交接」，把主助手发出的任务和成员回复对起来。收到回复后，再去「文件」确认交付物。想单独追问时，从「成员」进入私聊。

![交接面板列出主助手的三次派单和成员回复](media/group-handoffs.png)

## 检查交付文件

右侧可以找到「周末行程.md」和「景点清单.csv」。列表来自当前对话已加载的消息。文本预览最多显示前 64 KB，核对完整内容时请打开原附件。截图使用可选的「湖畔夜话」主题。

![湖畔夜话主题下，右侧文件栏列出行程和景点表](media/group-lake.png)

## 复跑三个项目的 20 项测试

在仓库根目录使用 Node.js 24 运行以下命令。第一组检查工单统计，第二组检查发布规则，第三组验证重复导入修复。

```sh
node --test docs/examples/ticket-status/tickets.test.mjs
node --test docs/examples/release-check/release.test.mjs
node --test docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
```

[工单统计](examples/ticket-status) · [发布检查台](examples/release-check) · [工单修复及旧实现](examples/ticket-import) · [仓库输入与输出](examples/warehouse)
