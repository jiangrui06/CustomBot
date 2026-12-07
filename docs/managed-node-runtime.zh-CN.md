# Windows 助手独立 Node 运行环境

2026-12-04：针对用户安装 DeepSeek 时遇到旧 Node API 报错，Windows x64 桌面包内置 Node 24.23.0 LTS 与其官方 npm。只用于 CustomBot 自管 npm 安装和自管目录内的 Node CLI；不改系统 PATH、注册表、全局 npm 前缀或外部工具旁的 Node。原有外部 CLI 继续使用原解析路径。安装依然严格检查包的 engines，未来要求更高版本的工具会明确失败，不绕过检查。

## 设计依据

查阅日期 2026-12-04：[Node 官方发行目录](https://nodejs.org/dist/v24.23.0/)、[校验值](https://nodejs.org/dist/v24.23.0/SHASUMS256.txt)、[npm scripts](https://github.com/nodejs/node/blob/main/deps/npm/docs/content/using-npm/scripts.md)。采用维护中的 Node 24 LTS 官方 Windows ZIP，固定归档及二进制 SHA-256；Node 及第三方条款随官方 LICENSE 分发，npm Artistic-2.0 及依赖许可证保留。构建后记录完整文件哈希，打包时复核。

复用现有 npm 安装、应用自管前缀、Windows shim 解析、spawnCli/execCli 和 afterPack。没有添加第二套安装器或版本管理框架。拒绝自动修改全局 Node，避免影响用户其他项目；拒绝将 Electron 当普通 Node，避免原生模块 ABI 差异；不在用户首次安装助手时临时下载运行环境，避免额外网络故障点。代价是安装包增大，维护者需跟进 LTS 安全更新并重新验证。仅验证 Windows x64，其他平台保持原行为。

## 验证边界

自动化 88 项通过、29 项跳过。真实 npm 本地 fixture 在无 Node 的子进程 PATH 下安装成功，安装脚本、CLI 及 CLI 的 node 子进程均使用独立 Node；父进程 PATH 未改变。外部工具保留邻接 Node、无资源/不支持平台回退及不兼容 engines 拦截均有测试。真实 DeepSeek 安装、打包与桌面结果以 `.local/release-0.1.6/managed-*-report.json` 和对应日志为准，未生成成功报告的项目不能视为通过。

不承诺所有工具适配此 Node；原生编译工具、网络、供应商登录和配额仍可能成为独立阻塞。该方案不会修复用户在外部终端自行执行的 npm 安装。

## 本轮实测结果

- 后续诊断及 DeepSeek 回归：71 项通过、1 项跳过，与上面的组合回归存在重叠，不相加为独立测试数。
- 独立真实安装：DeepSeek Harness 0.2.2-rc.5 安装及 `--version` 通过（`managed-dsh-report.json`）。
- 原生桌面：从打包版渲染页调用应用安装入口，安装项目固定版本 0.2.2-rc.1，返回 HTTP 200、state=available、authenticated=false（`managed-native-report.json`）。这是原生应用 API 流程验收，没有人工视觉验收，也没有进行模型调用；不能把已安装写成已登录或模型可用。
- 首次打包被完整性检查拦截：npm 嵌套依赖被打包器过滤；修正 afterPack 完整复制并核对哈希后再打包。另一次测试启动发生在包文件复制未完成时，启动失败日志保留，不算产品验收失败或成功。
