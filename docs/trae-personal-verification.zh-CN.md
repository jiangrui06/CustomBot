# Trae 个人版接入核验（2026-11-30）

## 结论与边界
本机 Trae CN 3.4.25 个人版能够通过桌面任务处理共享项目。官方 CLI 当前要求企业账号；个人桌面登录不是 CLI 授权。MCP 是 Trae 调用工具的入口，不自动提供让 CustomBot 调用 Trae 的接口。未发现可直接复用的官方个人版 ACP 服务。

本次采用已有桌面程序，由协调者通过界面提交任务，随后共享文件交接给 CustomBot 的 Hermes、DeepSeek 驱动。没有采用旧的固定端口 CDP 演示脚本。此方案依赖桌面窗口和协调者操作，尚不是产品内无人值守的群聊适配器，未给个人账号创建虚假的已连接状态。

## 依据与选择
- https://forum.trae.cn/t/topic/44307：官方支持说明个人账号不支持 CLI。
- https://forum.trae.cn/t/topic/605056：近期相同答复。
- https://docs.trae.cn/ide_model-context-protocol：MCP 客户端能力。
- https://github.com/bytedance/trae-agent：MIT 开源代理，但需要独立模型配置，不能复用个人版订阅；未引入。
查阅日期：2026-11-30。桌面方式不引入依赖；维护风险是界面、焦点和完成状态变化。官方接口出现前不将其包装成稳定后台服务。

## 真实任务
隔离项目：`.local/personal-trae-team-20261130`。
Trae：费用汇总纯函数、TRAE-HANDOFF.md。
Hermes：读取 Trae 交接，实现 CLI、HERMES-HANDOFF.md。
DeepSeek：读取双方交接，使用文件工具编写测试和验收说明；终端测试由协调者独立运行，不放宽本机沙箱。
独立验收位于项目外 `.local/personal-team-acceptance.test.mjs`，避免实现者修改验收断言。

源代码中已纠正 Trae 连接提示，安装 CLI 后也显示企业账号限制。桌面安装版本未更新，未生成安装包。

## 验收结果
Trae 桌面真实生成 domain.mjs 和交接；Hermes、DeepSeek 真实连接检查均返回 OK。Hermes 生成 cli.mjs，DeepSeek 生成 team.test.mjs。协调者执行 DeepSeek 的 27 项测试与独立 7 项测试，共 34/34 通过、0 跳过。日志 `.local/personal-team-final-tests.log`。LocalAiApps 组件测试 1/1 通过；提示变更未在已安装桌面版本验收。未生成安装包。
