# Hermes、DeepSeek 与 Trae 接入修复

2026-11-27。

## 已定位与修改

- Hermes：自定义 Ollama 地址漏了 `/v1`；补正后发现默认模型 `deepseek-v4-flash:0731` 已被服务撤下（HTTP 410）。保持同一服务及凭据，改用其当前公布的 `deepseek-v4.1-flash`。原配置备份在原目录 `config.yaml.custombot-before-endpoint-fix-20261127`。真实连接检查通过。
- DeepSeek：桌面使用 `jj` 自定义路由，ACP profile 原为空。将桌面模型路由配置适配到 ACP 的 `acp` 与 `llm-pi-ai` 入口，继续引用原生凭据库，未复制密钥到产品代码。原 ACP patch 已就地备份。产品登录检测增加当前自定义路由引用的凭据识别，默认选择保留会话当前模型。真实连接检查通过。
- Trae：使用官方 Windows 安装脚本安装 CLI 0.217.0，保留既有命令；补上安装目录发现。`--acp` 接口存在，但此官方发行版明确不支持 `login --from-app`，登录转到官方企业账号页面；尚未获得登录成功结果，不能声称模型或开发验收通过。

## 验证与边界

相关自动化 84 项通过、17 项按平台跳过；类型检查与服务构建通过。真实开发项目：`.local/repair-development-project`，Hermes 实际生成模块、CLI 与交接说明。独立验收测试不由模型修改。

DeepSeek 模型调用恢复，但其本机 Windows 沙箱终端遇到 ACL 限制。没有放宽电脑权限；后续文件工具开发与协调者独立运行测试，不能证明 DeepSeek 的终端命令能力恢复。首次等待审批超时属于测试脚本缺少审批处理，不算连接失败。后续脚本仅允许本次指定产物的文件操作。

证据：`.local/repair-real-development.log`、`.local/deepseek-repair-check.log`、`.local/deepseek-real-development-retest.log`、`.local/repair-development-tests.log`、项目内各工具事件与交接文件。Trae 登录仍需用户完成。没有生成安装包，没有提交或创建分支。

来源（2026-11-27）：[Ollama 官方兼容接口](https://github.com/ollama/ollama/blob/main/docs/api/openai-compatibility.mdx)、[Trae 官方安装说明](https://docs.trae.cn/cli_get-started-with-trae-cli-2)。

开发产物验收：Hermes 生成 domain.mjs 与初版 cli.mjs，DeepSeek 实际使用文件工具修改 cli.mjs 的 --help 并写入 DEEPSEEK-HANDOFF.md；协调者运行最终 6 项独立测试全部通过。此结果不包含 Trae，也不证明 DeepSeek 终端执行已恢复。
