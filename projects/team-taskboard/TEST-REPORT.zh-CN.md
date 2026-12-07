# 离线任务看板 · 测试报告（最终）

- 项目：`D:/CustomBot/projects/team-taskboard`
- 测试执行人：DeepSeek 测试
- 报告日期：2026-11-26
- 被测版本：Trae 阶段一交付的 8 个文件
- 测试代码：`domain.test.mjs`（Node 内置 `node:test`，34 项测试）

## 一、最终结论

**通过。** 未发现阻塞交付的功能缺陷。

- 领域单元测试：**34 / 34 通过，0 失败，退出码 0**（Trae 于 22:04:55 用 Node v22.23.2 执行；原始 TAP 日志 `artifacts/node-test.log` 已由 DeepSeek 逐项核对）。
- UI 核心链路：**通过**。新增、编辑、删除、三列流转、搜索、优先级筛选、统计、刷新持久化、JSON 导入失败不覆盖、合法导入替换、导出内容、375px 窄屏均已实测。
- 本地服务：**通过**。`/`、`/app.mjs`、`/domain.mjs` 返回 200；缺失文件 404；编码路径穿越 403；空字节 400。POST 405 与 MIME 由 Trae 验证，本次未独立复现。
- 测试文件被 Trae 修改过 1 行测试夹具，已复核并接受，详见 3.1。

## 二、执行环境与方式

- 平台：Windows，DSH workspace-write 沙箱。
- 限制：DeepSeek 的 `pwsh` 在命令启动前报 `windows-acl workspace grant failed: Win32Error 5`，`The command did not run`。未改 ACL、未关闭沙箱。
- 单元测试由 Trae 对当前文件执行，原始 TAP 日志 `artifacts/node-test.log`：`tests 34 / pass 34 / fail 0`，耗时 143.1149ms，退出码 0。
- UI 验收方式：浏览器安全策略把 Trae 启动的 `127.0.0.1:4179` 视为“非本机器人启动的服务”并拦截，因此改用**真实 `index.html` + 真实 `app.mjs`/`domain.mjs`** 在本地文件页注入执行；除模块加载方式外未改任何业务代码。服务端另用独立 HTTP 请求复核。
- 这一限制只影响“通过 4179 页面交互”的路径；UI 代码本身执行的是同一份源码。

## 三、执行结果

### 3.1 单元测试与测试文件复核

| 项目 | 结果 |
| --- | --- |
| 测试数 | 34 |
| 通过 / 失败 | 34 / 0 |
| 退出码 | 0 |
| 耗时 | 143.1149ms |
| 执行者 | Trae（DeepSeek 环境被 ACL 阻塞） |
| Node | v22.23.2 |
| 原始日志 | `artifacts/node-test.log`（6403 字节，214 行） |

> **版本核对（22:04 完成）**：用户独立复跑曾得到 33/34，失败点为 `query: 'login'` 期望 `[a,d]`、实际 `[d]`，与修正前的夹具完全一致（当时 a 只有中文）。当前磁盘第 197 行 a 的描述为「登录页 login 错误提示」，含字面量 login。Trae 已于 22:04:55 用 Node v22.23.2 对当前文件重跑，原始 TAP 日志落盘为 `artifacts/node-test.log`（6403 字节、214 行）：第 16 项为 `ok`，末尾 `# tests 34 / # pass 34 / # fail 0`，耗时 143.1149ms，退出码 0。DeepSeek 已核对日志，确认 33/34 来自修正前版本，当前文件为 34/34。

Trae 修改了 1 行测试夹具：任务 a 的描述由 `登录页错误提示` 改为 `登录页 login 错误提示`。原因：原断言要求 `query: 'login'` 同时命中 a 和 d，但 a 当时只有中文“登录”，本身自相矛盾。复核结论：只改测试数据，不放宽断言；a 仍由描述命中、d 仍由标题 `LOGIN` 命中，大小写不敏感的原意保留。**接受该修改。**

### 3.2 UI 验收（实测值）

| 场景 | 操作 | 实测结果 |
| --- | --- | --- |
| 新增 | 依次创建高/中/低优先级 3 条任务 | 三列分别 1 条，统计 3 / 1 / 1 / 1，完成率 33% |
| 编辑 | 改标题并调整优先级 | 卡片即时更新，统计不变，toast“任务已更新” |
| 状态流转 | 待办 → 进行中 → 已完成 | 列计数 1/1/1 → 0/2/1 → 0/1/2，完成率 33% → 67% |
| 删除 | 删除 1 条进行中任务 | 剩余 2 条，完成率 100%，toast“已删除…”；无确认框（已约定） |
| 搜索 | `login` / `LOGIN` | 仅命中描述含 login 的任务；大小写不敏感 |
| 优先级筛选 | 高 / 中 | 高优先级 0 条；中优先级 2 条 |
| 空标题 | 输入纯空格提交 | 弹窗保留，提示“任务的标题不能为空” |
| 持久化 | 刷新页面后重新加载应用 | 已导入的 1 条任务自动恢复，统计 1 / 0 / 1 / 0，完成率 0% |
| 非法 JSON 导入 | 上传损坏 JSON | 提示“导入内容不是合法的 JSON”，旧 2 条数据与 UI 均未变化 |
| 重复 id 导入 | 上传两条同 id 任务 | 提示“第 2 条任务的 id 与前面的任务重复：dup-1”，旧数据未变 |
| 合法导入 | 上传 1 条合法任务 | 整体替换为 1 条进行中任务，统计与列同步更新 |
| 导出 | 点击导出并捕获 Blob | 508 字节、2 条任务、7 个字段、格式化 JSON，内容可解析 |
| 导航视图 | 点击“进行中” | `is-active` 与 `aria-current="page"` 正确，列表仅该状态任务 |
| 375px 窄屏 | 375×812 iframe 截图 | 侧栏改为顶部堆叠、导航横向滚动、统计两列、新建按钮通栏、看板单列 |

### 3.3 服务端验收（独立 HTTP 请求）

| 请求 | 结果 |
| --- | --- |
| `GET /` | 200，返回看板 HTML |
| `GET /app.mjs` | 200，返回完整模块源码 |
| `GET /domain.mjs` | 200，返回完整模块源码 |
| `GET /no-such-file.txt` | 404 |
| `GET /..%2f..%2fWindows%2fwin.ini` | 403，未泄漏根目录外文件 |
| `GET /%00` | 400 |
| `POST` | 405（Trae 验证，本次未独立复现） |
| MIME | HTML/CSS/JS 正确（Trae 验证，本次未独立复现） |

## 四、测试覆盖矩阵

| 接口 | 测试数 | 覆盖内容 |
| --- | --- | --- |
| `createTask` | 8 | 默认值、UUID、ISO 时间、忽略输入 id/时间、trim、空标题、100/101 字、emoji 码点、非法类型与枚举、描述可选 |
| `updateTask` | 5 | 只更新 patch、不改入参、id/createdAt 恒定、updatedAt 刷新、忽略越权字段、非法 patch、空 patch |
| `filterTasks` | 6 | 空筛选、`''`/`all`/`null`/`undefined`、标题+描述、大小写、状态/优先级组合、非法枚举 |
| `getStats` | 4 | 空数组、三列计数、整数完成率 0–100、非法参数 |
| `parseImport` | 7 | 合法数组、损坏 JSON、非数组、字段缺失/类型错误、重复 id、非对象条目、整体失败、空数组、对象输入 |
| `serializeTasks` | 2 | 格式化 JSON、导出再导入、描述缺省、非数组报错 |
| 常量/错误类型 | 1 | STATUSES、PRIORITIES、ValidationError |

## 五、未验证项与限制

1. `node --test` 由 Trae 执行，DeepSeek 因 ACL 未能本机复跑；但已核对 `artifacts/node-test.log` 原始 TAP 输出（非摘要），确认 34/34、第 16 项 ok。
2. POST 405 与响应头 MIME 未由 DeepSeek 独立复核。
3. UI 在 `file://` 下以真实源码执行，未经由 4179 的浏览器交互；服务端与页面分别验证。
4. 560px 以下弹窗“状态/优先级”单列布局仅做 CSS 静态确认，未在真实设备截图。
5. 键盘 Tab 顺序、焦点陷阱、屏幕阅读器未系统测试。
6. 仅测 Chromium，未测 Firefox/Safari/移动端真机。
7. 多标签页并发写入、localStorage 配额耗尽未测。

以上限制不改变“核心功能通过”的结论，但不能据此宣称全平台、全输入法、全浏览器验收完成。

## 六、复现命令

```powershell
cd D:/CustomBot/projects/team-taskboard
node --test domain.test.mjs
node --check domain.mjs
node --check app.mjs
node --check server.mjs
node server.mjs
```

建议后续由 Trae 或具备正常 shell 权限的环境复跑一次，并将原始输出保存为构建证据。
