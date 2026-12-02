# CustomBot · 从扫描工具到交付

[项目首页](../README.md) · [13 秒桌面录屏](media/walkthrough.mp4) · [繁體中文](showcase.zh-TW.md) · [English](showcase.en.md)

以下截图来自 Windows 上运行的 CustomBot 0.1.5。开发任务使用隔离工作目录，仓库订单使用示例数据。

## 找到本机工具

点击自动适配后，列表里的 WorkBuddy 和 ZCode 标为“已发现 · 待验证”。选择其中一项后仍需验证它能回复，再创建 Bot。图中遮盖了本机安装路径。

![找到本机工具](media/tool-discovery.png)

## 查看团队成员

团队地图列出主助手与四个独立 Bot。为不同项目组队时，可以从这里查看每个助手使用的引擎。

![查看团队成员](media/team-map.png)

## 开发一个发布检查台

WorkBuddy 先定义三项计数，ZCode 消费这个接口。下图是 ZCode 在群内返回的可执行函数：即便没有失败，全跳过也要暂缓发布。Codex 用该决定生成 Markdown，DeepSeek Harness 再提供五组测试向量。

![开发一个发布检查台](media/release-rules.png)

协调者把三段模块和五组数据串起来运行。测试还捕捉到一个 JavaScript 类型转换问题：嵌套数组 `[['pass']]` 被当成成功。WorkBuddy 修复后，五组业务样例和四项输入校验一起通过。

本轮的 DeepSeek Harness 首次通过 Windows 批处理入口启动时失败，改用其已安装桌面版自带的 CLI 入口后返回了五组测试数据。

## 复现并修复重复导入

Codex 先把重复上传后的预期顺序写进测试；WorkBuddy 改为按 ID 合并；ZCode 补测同批和历史重复。下图是 ZCode 的测试代码和协调者跑完新旧实现后回传的结果。

![复现并修复重复导入](media/ticket-regression.png)

## 核对业务交付

WorkBuddy 算完库存后主动附上原始订单与补货表，Codex 逐行检查。A 与 C 共缺 29 件，两者都不能用 B 的余货补足。

![核对业务交付](media/warehouse-review.png)

## 把验收记录留给下一次任务

把本轮的发布规则、工单回归和仓库复核整理成三份 Markdown，导入“开发验收手册”。下面打开的是实际保存的发布检查台记录。

![把验收记录留给下一次任务](media/knowledge.png)

## 复跑开发示例

在仓库根目录用 Node.js 运行。两个示例共 12 项测试，均使用 Node.js 内置测试框架。

```sh
node --test docs/examples/release-check/release.test.mjs
node --test docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
```

[发布检查台](examples/release-check) · [工单修复及旧实现](examples/ticket-import) · [仓库输入与输出](examples/warehouse)
