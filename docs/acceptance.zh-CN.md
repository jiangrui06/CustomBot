# CustomBot 0.1 Windows 预览版验收

日期：2026-11-26。环境：Windows x64，Node.js 24.20.0，Electron 43.7.9，Codex 0.171.0-alpha.13.2。基线 OpenMausBot 868a474。代码未提交、未推送、未新建分支。

## 交付
- Windows 安装包：release/CustomBot-0.1.0-setup.exe（未签名）。
- 解压运行包：release/CustomBot-0.1.0-x64.zip。
- 本机预览：.local/Start-Preview.cmd，使用隔离的 .local/desktop-profile，已连接本机 Codex；保留一个助手、一个真实项目及示例知识库。
- 主助手、助手创建/编辑、项目群聊、知识与记忆均已实现。通用模型、Codex/Claude 驱动、MCP/Skill、权限、会话恢复沿用上游；没有另建调度框架。

## 自动化结果
- 最终类型检查和生产构建通过。
- 最终 9 个回归文件：303 通过、2 跳过。跳过的是 Windows 不适用的 POSIX 权限/所有者检查，不是失败。
- 4 个服务端集成文件：33 通过。包含取消、重启恢复、群聊协调，以及组装后的真实请求上下文不带私人笔记、只带绑定资料的检查；这些运行使用模拟 CLI，不能冒充真实 Claude 验收。
- 另有助手草稿/创建状态及目录校验回归通过。不同批次存在重叠，不累加成虚假的总测试数。

## 真实验收
| 场景 | 结果与证据 |
|---|---|
| 本机 Codex | 实际创建 hello.txt，命令读回 CUSTOMBOT-LIVE-OK |
| 双助手项目 | 负责人调用 coordinate_bots；成员写 index.html；负责人再用 shell 核对「星河工作室」标题；两者均为真实 Codex |
| 总管管理 | 真实聊天创建「文案验收助手」，模型及提示词正确；再创建含两个成员的项目群 |
| MCP / Skill | 复用可控测试 MCP 服务；真实 Codex 调用 read_notes 得到只在工具结果中的值，并执行 Skill 的输出约定。连接与 Skill 关闭后，工具不再可用、没有新的调用记录 |
| 知识 | 浏览器实际创建库、上传 Markdown、绑定项目；真实模型答出唯一事实与来源。自动化另验证更新、删除、解绑、中文检索、事务失败回滚和不同绑定范围 |
| 桌面完整流程 | 安装前打包程序内通过界面创建助手、创建项目、发送任务；真实 Codex 写 desktop-ok.txt 并命令验证 DESKTOP-CODEX-OK |
| 中途停止 | 真实命令先等待 30 秒再写文件；执行中停止，任务回到空闲，35 秒后待写文件仍不存在 |
| 浏览器与界面 | 创建流程、错误草稿保留、知识绑定加载保护、480px 对话框、亮暗主题、Escape 与焦点返回通过 |
| 安装与卸载 | 安装器退出 0；安装后的程序启动并保留助手、项目、聊天、文件。卸载退出 0，移除程序但保留隔离资料与项目 |

## 限制与待补验收
- 用户已同意暂缓：本机未安装 Claude Code，真实 Claude 及 Codex/Claude 跨驱动协作未验收；保留了驱动和入口。
- 尚未验证旧版本升级、全新账号登录、所有通用模型/MCP 组合、中文超长路径、持续多日负载及 macOS/Linux。
- 同目录执行互斥只覆盖本应用管理的回合，不控制外部进程、父子目录或完整访问下任意绝对路径写入。知识绑定限制自动检索与注入，不等于操作系统访问隔离。
- 首轮 goal 协作记录出现一次额外的成员只读复核；文件未重复创建，任务最终空闲。尚未建立复杂项目的轮数或费用保证。
- 本轮是可运行预览交付，不宣称原设计草案 A01–A14 的所有子场景或正式发布门槛已全部通过。特别是跨驱动项目 A06 和升级路径仍待补。

测试浏览器、桌面测试进程和服务已关闭；临时安装已卸载。保留有用验收证据与可供用户继续体验的隔离预览数据。未改用户原有 Codex/Claude 配置。

[主界面](verification/custombot-0.1/final-home.png) · [知识库](verification/custombot-0.1/final-knowledge.png) · [实际桌面交付](verification/custombot-0.1/desktop-project.png) · [结构化记录](verification/custombot-0.1/summary.json) · [安装记录](verification/custombot-0.1/install-evidence.json) · [SHA-256](verification/custombot-0.1/artifacts.json)

## 2026-11-26：语言设置更新

设置默认打开应用页，顶部可以切换语言。首次启动默认简体中文；已有选择优先，显式选择“跟随系统”仍有效。主界面、创建助手、项目群聊和知识库新增文字支持简体、繁体、英文；上游未翻译的高级内容及其他语种缺失的新增文字回退英文。

验收：83 项相关自动化测试通过，类型检查及生产构建通过。真实 Chrome（英文系统语言）验证首次中文、三语即时切换和刷新保存；打包后的 Windows 桌面验证英文选择跨完整重启保留，再切繁体和简体成功。测试使用隔离资料，无模型调用。

[桌面语言设置](verification/custombot-0.1/language-desktop.png)。安装器及 ZIP 已更新；本轮未重复安装/卸载验收。之前 artifacts.json 的散列对应初版，更新包散列见 language-artifacts.json。
