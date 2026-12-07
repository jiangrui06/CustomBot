# AI 自动扫描：多环境隔离回归（2026-12-03）

[繁體中文](ai-discovery-environments-20261203.zh-TW.md) / [English](ai-discovery-environments-20261203.en.md)

范围：现有 Windows 自动发现能力，不新增厂商、框架或全盘搜索。源码 0.1.5，基线 `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`。不修改系统 PATH、注册表、ACL、正式聊天或厂商账号，不生成安装包。

## 隔离矩阵与修复

- PATH 带引号、中文、空格、括号和 `&`：作为路径解析，不作为 shell 命令执行。
- 命令自带 `.exe/.cmd`：先检查原名，避免只查找 `codex.exe.EXE`。
- 同名目录、缺失文件、重复/大小写不同的 PATH：只接受文件，保持优先级并去重；目录不能遮挡后面的有效 shim。
- 用户安装、系统安装、32 位安装布局：分别在临时目录模拟 LOCALAPPDATA、ProgramFiles、ProgramFiles(x86)。不代表实际运行了不同 Windows 系统或架构。
- 安装后重扫、卸载后重扫：不保留不存在的候选。
- 多份 WorkBuddy：自动扫描优先完整运行时；手动指定不完整安装时如实显示缺组件，不能偷偷替换。扫描不修改传入的 inventory 数组。
- 只扫描指定目录：Kimi 仅使用该目录及既有受支持子目录内 CLI，不借用外部 PATH。桌面 Claude、Cursor、Antigravity 不冒充可用 CLI。
- 权限拒绝：对指定临时路径注入 EACCES，验证继续检查其他位置；没有更改真实 ACL。
- 本地 Ollama/LM Studio 服务：模拟 401/403/500/503、无模型、混合畸形模型条目、超时/拒绝连接/拒绝重定向。修复列表中 null 导致有效模型也被丢弃的问题；错误不产生成功连接状态。超时等使用拒绝响应注入，并非真实网络故障时延测试。

复用现有扫描器、PATH 解析及适配器，属于兼容性修复，无新增第三方实现。新增测试文件 `server/ai-discovery-environments.test.ts`、`server/ai-discovery-services.test.ts`。假 exe/cmd 只证明发现逻辑，不证明工具可执行、账号已登录或模型调用成功。

## 证据与边界

最终自动化：9 个文件、92 项通过、17 项按平台条件跳过；后端 TypeScript 检查通过。新增两份测试共 26 项。原生 Electron 开发版连续两轮扫描分别 1384/1254 ms，每轮 11 个候选（含 1 个可辨识的假 Codex 路径样本；不同真实 Codex 安装保留各自候选）。真实工具包括 Hermes、Codex、DeepSeek Harness、ZCode、Kimi Code、WorkBuddy、Trae；Antigravity 为缺运行时，Ollama 为无模型。这是当时本机状态，不是永久兼容承诺。

原生验收确认每轮候选 ID 无重复、文件夹扫描仅返回该目录样本、移除样本后扫描为空；没有执行假程序、发送适配验证 POST 或新增 Bot。应用、服务和临时 profile/安装目录已清理。前端未修改，桌面使用现有构建配合本轮源码服务。初次验收脚本遗漏点击“添加 Bot”页签，修正脚本后通过；该定位超时不是产品扫描失败。

证据目录 `.local/discovery-environments-20261203`：`before.log` 保存最初 7 项失败/8 项通过的复现；`services-before.log` 保存畸形列表失败；`final-tests.log` 为最终回归，`typecheck.log` 为后端类型检查。原生桌面只读扫描证据另见 `native-report.json` 和 `native-scan.png`。

真实扫描使用独立 CustomBot profile，读取当前机器安装清单并加入可识别的临时路径样本；不执行连接验证、不自动创建 Bot。不得将单机扫描或 Windows fixture 等同于 macOS/Linux、企业组策略、网络盘、真实权限限制、不同 Windows 版本或所有安装器的全面验收。注册表视图和开始菜单沿用现有逻辑，本轮未通过修改真实注册表构造场景。已安装版不更新。
