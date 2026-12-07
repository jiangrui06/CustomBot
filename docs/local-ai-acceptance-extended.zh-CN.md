# 本机软件扩展验收

日期：2026-11-27。使用本机已有运行组件和登录，CustomBot 配置与机器人数据均使用临时隔离目录。没有安装第三方组件、修改用户模型配置或生成安装包。

| 软件 | 实测范围 | 结果 |
| --- | --- | --- |
| Codex | 现有 CLI、真实连接检查、JSON 排序与求和任务 | 任务答案正确：`[2,2,5,7]`、`16` |
| WorkBuddy | 安装位置检测、自动配置、真实回复、小任务、桌面重复验证 | 任务答案正确；重复连接不新增或覆盖配置 |
| Hermes | 现有 CLI、真实连接检查、小任务 | 小任务返回上游 Ollama HTTP 404；不能算可用 |
| DeepSeek Harness | 已安装 CLI 经产品驱动调用模型 | 缺少 `deepseek-official` 路由 API Key；未完成任务 |
| Trae | 已安装桌面软件与 CLI 检测 | 找到桌面，未找到 traecli，未进行真实模型验收 |
| Ollama | 本机服务 `/api/tags` | HTTP 200，模型列表为空；未进行推理 |
| Claude / Cursor Agent | 产品已知路径和 PATH 检测 | 未找到 CLI，不代表全盘没有其他形式的软件 |

发现并修复：原连接检查把任何非空回复当作成功，Hermes 的上游报错文本因此可能显示通过。现在必须返回检查请求要求的 OK 确认，非确认文本返回失败并经过密钥脱敏。新增真实报错格式的回归测试。首次 Hermes 的 `ok:true` 结果已被后续任务证据推翻，不计为通过。

桌面验收覆盖：不存在的手动路径显示错误且不偷偷退回自动路径；WorkBuddy 自动连接与真实回复；重复验证后配置保持不变；重新检测；Trae 缺组件说明。隔离窗口与端口 8911/8912 服务测试后关闭。

自动化：扩展集合 87 通过、17 项按平台条件跳过；修复后相关 31 项回归通过。两组有重叠，不能相加。类型检查和服务构建结果见日志。未验证复杂开发任务、所有版本和其他平台。

证据：`.local/local-ai-matrix-fixed.log`、`.local/local-ai-tasks.json`、`.local/local-ai-desktop-extended.log`、`.local/local-ai-check-regression.log`、`.local/local-ai-typecheck-extended.log`。
