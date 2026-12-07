# Kimi Code 与 ZCode 适配记录

## 模型列表修复（2026-11-30）

ZCode 启动器未响应 `--version`，被健康检查判为超时；ACP 模型 ID 使用 JSON 字符串，被公共模型发现的安全格式校验过滤。现在版本探测直接返回适配器版本，缺失可执行文件仍失败；模型 ID 改为包含提供方和模型信息的稳定 SHA-256 标识，不放宽公共校验，并继续接受旧 ID 的选择请求。

4 个测试文件、38 项测试通过，包含真实 ACP 传输发现模型、模型选择映射和版本探测回归；服务端 TypeScript 和修改文件 lint 通过。隔离数据真实验收读取到 glm-5.4、GLM-5.3-Flash，并使用发现的 glm-5.4 ID 完成模型调用验证；证据 `.local/zcode-model-acceptance.json`。当前开发预览已通过 refresh-models 接口刷新，状态 available，模型列表已确认。未改变用户 Bot 的默认选择，未打包。

日期：2026-11-30。基线 `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`；保留已有本地改动，不创建分支、不提交、不打安装包。本文更新此前复验记录中“尚未识别”的状态。

## 后续修复：原生可用、适配失败

用户确认 ZCode 原生可聊天后，对照原生日志证实其免费 Start Plan 有效。此前“无可调用模型”是适配隔离环境不完整，不能据此认定账号没有可用额度。以下早期验收记录中的 ZCode 阻塞结论已被本节取代，Kimi 结论不变。

修复三个遗漏：从本机原生状态保留现有 `deviceMid`，交由原生代码生成必要请求头（不生成新身份，也不复制遥测历史）；保留原生首选模型的思考档位，主动选择新模型时按官方模型目录规则补齐档位；向原生 CLI 传递已安装应用的真实 `ZCODE_APP_VERSION`。此前依次表现为 Start Plan 查询 HTTP 400、缺少 reasoning level、模型空回复。

修复后，真实连接检查收到 `OK`；Windows Electron 设置页完成自动扫描、选择 ZCode、验证并持久化 Bot；重复连接复用原 Bot。创建的 Bot 实际回复“ZCode连接成功”，消息记录 `turnSucceeded: true`，不是模拟服务。验收使用独立数据目录，未替用户修改正式 Bot 或购买套餐。22 文件回归为 314 项通过、24 项原有 Windows 条件跳过、0 失败。证据：`.local/zcode-fixed-acceptance/report.json`、`.local/zcode-fix-regression.json`。保留实验性 4.0.0 版本边界和原生交互确认限制，不把一次文字会话扩大为所有工具能力验收。当前开发预览在下一次连接时直接加载更新后的适配文件，无需重装。

## 实现与复用决策

- 扫描复用 Windows 注册表、运行进程与标准安装目录的有界发现，不遍历整块磁盘，不在扫描时调用模型或安装软件。实际发现 `E:/Kimi Code/Kimi Code.exe` 和 `E:/ZCode/ZCode.exe`。
- Kimi 桌面 1.5.1 与 CLI 是不同组件。优先复用已有 CLI 和 `kimiAgent` 驱动；没有 CLI 时，用户选择连接后使用现有 npm 安装器安装官方 `@moonshot-ai/kimi-code@2.8.1`，再走原有验证与创建事务。失败不保存服务商、不创建 Bot；取消后保留已安装运行时，重试不重复安装。
- ZCode 桌面 4.0.0 内置 CLI 0.18.0 使用自己的 Protocol，不是 ACP。复用现有 `customAcp` 驱动，通过薄适配层调用已安装应用的原生服务、账号解密服务、模型目录和会话执行器。没有增加 Agent 框架或依赖，没有重新实现鉴权或分发厂商代码。
- ZCode 原生服务没有公开独立导出，因此运行时在隔离目录生成临时模块，按符号标记接入原生服务。仅接受已检查的 4.0.0；版本或导出变化立即报错，不能假定未来版本兼容。这是维护成本较高的实验性连接，UI 已明确标注。采用该方案是因为单独启动内置 CLI 无法同步桌面账号模型，直接视作 ACP 也不成立。
- 会话使用当前安装版本仍提供的兼容接口。ACP 侧只在收到对应回合的成功结束事件及非空模型回复后完成；发送 ACK、工具成功、部分回复、其他回合事件都不算验证成功。支持模型切换、MCP 参数透传、工具状态、取消、超时和错误；目前仅文字输入，不支持原生交互确认、跨进程会话恢复或桌面浏览器能力。遇到原生交互要求会停止并说明，不能默默批准。
- 原生临时环境只复制必要的加密凭据、服务商配置和少量账号选择设置，使用原生加密服务；不复制用户 Bot、任务或聊天。退出清理；Windows 强制终止后的残留仅在确认所属进程已退出后清理。凭据不进入扫描返回值或验收报告。

查阅于 2026-11-30：[Kimi 官方 CLI 文档](https://www.kimi.com/code/docs/en/kimi-code-cli/reference/kimi-command)、[Kimi Code 源码（MIT）](https://github.com/MoonshotAI/kimi-code)、[ZCode 官方源码（Apache-2.0）](https://github.com/zai-org/ZCode)、[ZCode 协议说明](https://github.com/zai-org/ZCode/blob/a4b4445141eb7d3b3e99eada9292775383bfc44e/docs/zcode-protocol.md)。ZCode 参考提交为 `a4b4445141eb7d3b3e99eada9292775383bfc44e`，仅参考并调用用户现有安装，不引入其整套服务框架。

## 验证与限制

- 相关回归：22 个文件，311 项通过、24 项沿用安装器测试的 Windows 跳过条件，0 失败。覆盖前次公告回归、自动适配事务、Kimi 驱动与新增 ZCode 协议/清理测试。前后端 TypeScript、本次范围 lint 通过。
- 官方 Kimi CLI 2.8.1 已实际安装并启动。真实账号返回：`Your current subscription does not have access to Kimi Code right now`。不是扫描故障，也不能宣称可成功创建。
- ZCode 原生服务实际启动、读取原生账号与模型目录；当前可执行模型为空，个人 Coding Plan 返回 `not-entitled`，Start Plan 查询另有 HTTP 400。连接返回可操作错误，不保存假 Bot。尚不能证明有权限账号下的真实成功对话、工具执行和创建 Bot。
- 成功结束、失败、旧回合隔离、超时、取消和模型选择由模拟原生服务验证；不能将这些测试写成真实模型验收。
- Windows Electron 设置页验收结果与截图见 `.local/kimi-zcode-acceptance/report.json`；回归明细见 `.local/kimi-zcode-regression.json`。开发预览资源重新构建，不生成安装器。
- 设置页实际完成扫描、分别选择验证、显示原生错误及“无新增 Bot/服务商”检查，手动添加 Kimi 也完成同样检查。真实 ACP 子进程通道的成功/失败验证使用模拟原生服务，不冒充付费模型成功。截图已查看，未邀请用户做人工视觉验收。
- 自建验收窗口、进程和验收数据已清理；失败调研留下的 6 个 `custombot-zcode-native-*` 目录、2 个 `zcode-acp-wire-*` 目录及 `.local/zcode-reference` 参考克隆仍保留。自动审批拒绝递归删除，原因仅返回 `blocked by policy`；临时脚本和复制的加密凭据已删除。保留 `.local/new-ai-runtime` 官方 CLI 与复验脚本，供账号可用后继续验证。
- 要完成两款工具的正向真实验收，需要先在原生应用确认账号能调用至少一个模型，再重新点击验证。没有替用户购买套餐或改动正式 Bot。未验收 macOS/Linux，也未执行全仓所有测试。
