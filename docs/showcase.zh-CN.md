# CustomBot · 项目群使用图解

[项目首页](../README.md) · [使用手册](custombot-guide.zh-CN.md) · [繁體中文](showcase.zh-TW.md) · [English](showcase.en.md)

看一遍「城市漫游设计组」的工作过程。以下四张截图取自 0.1.6 源码运行的桌面布局，使用隔离数据和测试引擎。图中规划的旅行产品仅为对话示例。

## 把合适的助手拉进群

在桌面高级模式中打开「助手库」，按姓名或角色搜索。可以先私聊确认各自擅长的工作，再创建项目群、指定负责人。示例中的 Codex 负责实现，WorkBuddy 分析数据，ZCode 测试与审查。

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

## Windows 0.1.5 实录与案例

[从扫描到建群 · 13 s](media/walkthrough.mp4) · [67 秒协作实录](media/three-bot-relay.mp4)

以下截图来自 Windows 上运行的 CustomBot 0.1.5。开发任务使用隔离工作目录，仓库订单使用示例数据。


<details>
<summary>展开旧版界面和实际项目记录</summary>

### 找到本机工具

点击自动适配后，列表里的 WorkBuddy 和 ZCode 标为“已发现 · 待验证”。选择其中一项后仍需验证它能回复，再创建 Bot。图中遮盖了本机安装路径。

![找到本机工具](media/tool-discovery.png)

### 查看团队成员

团队地图列出主助手与四个独立 Bot。为不同项目组队时，可以从这里查看每个助手使用的引擎。

![查看团队成员](media/team-map.png)

### 开发一个发布检查台

WorkBuddy 先定义三项计数，ZCode 消费这个接口。下图是 ZCode 在群内返回的可执行函数：即便没有失败，全跳过也要暂缓发布。Codex 用该决定生成 Markdown，DeepSeek Harness 再提供五组测试向量。

![开发一个发布检查台](media/release-rules.png)

协调者把三段模块和五组数据串起来运行。测试还捕捉到一个 JavaScript 类型转换问题：嵌套数组 `[['pass']]` 被当成成功。WorkBuddy 修复后，五组业务样例和四项输入校验一起通过。

本轮的 DeepSeek Harness 首次通过 Windows 批处理入口启动时失败，改用其已安装桌面版自带的 CLI 入口后返回了五组测试数据。

### 复现并修复重复导入

Codex 先把重复上传后的预期顺序写进测试；WorkBuddy 改为按 ID 合并；ZCode 补测同批和历史重复。下图是 ZCode 的测试代码和协调者跑完新旧实现后回传的结果。

![复现并修复重复导入](media/ticket-regression.png)

### 核对业务交付

WorkBuddy 算完库存后主动附上原始订单与补货表，Codex 逐行检查。A 与 C 共缺 29 件，两者都不能用 B 的余货补足。

![核对业务交付](media/warehouse-review.png)

### 把验收记录留给下一次任务

把本轮的发布规则、工单回归和仓库复核整理成三份 Markdown，导入“开发验收手册”。下面打开的是实际保存的发布检查台记录。

![把验收记录留给下一次任务](media/knowledge.png)

</details>

## 复跑三个项目的 20 项测试

在仓库根目录使用 Node.js 24 运行以下命令。第一组检查工单统计，第二组检查发布规则，第三组验证重复导入修复。

```sh
node --test docs/examples/ticket-status/tickets.test.mjs
node --test docs/examples/release-check/release.test.mjs
node --test docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
```

[工单统计](examples/ticket-status) · [发布检查台](examples/release-check) · [工单修复及旧实现](examples/ticket-import) · [仓库输入与输出](examples/warehouse)
