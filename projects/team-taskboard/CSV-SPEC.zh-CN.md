# 离线任务看板 · 导出 CSV 功能规格

> 阶段：三成员真实协作第二轮 · 第一阶段（需求与接口约定）
> 负责人：WorkBuddy 评审
> 状态：仅规格文档；未改业务代码与测试文件，未执行任何测试。

## 1. 目标与范围

为现有离线任务看板新增「导出 CSV」。复用已落盘的 `domain.mjs` / `app.mjs` / `index.html`，不引入依赖、不安装任何东西，只在项目目录 `D:/CustomBot/projects/team-taskboard` 内改动。

关键约束：

- CSV 只用于导出给人看、给表格软件打开，**不用于导回系统**。
- JSON 导入导出保持不变、互不干扰。
- CSV 导出的是**当前筛选结果**，即看板上此刻可见的任务（所见即所导）。

## 2. 职责分工与文件归属（禁止同时改同一文件）

| 文件 | 负责人 | 本轮改动 |
| --- | --- | --- |
| `CSV-SPEC.zh-CN.md` / `.zh-TW.md` / `.en.md` | WorkBuddy 评审 | 本阶段新增（已完成） |
| `domain.mjs` | Trae 开发 | 新增具名导出 `exportTasksCsv(tasks)`；不改既有 6 个接口 |
| `app.mjs` | Trae 开发 | 引入 `exportTasksCsv`；提取共享可见任务筛选；新增 CSV 下载事件 |
| `index.html` | Trae 开发 | 侧栏新增「导出 CSV」按钮 |
| `styles.css` | Trae 开发 | 仅当复用现有 `.btn .btn-ghost` 不足时才改（建议不改） |
| `domain.test.mjs` 或新增 CSV 测试文件 | DeepSeek 测试 | 独立编写 CSV 测试，不改业务文件 |
| `CSV-TEST-REPORT.*` | DeepSeek 测试 | 独立测试报告 |

## 3. 接口契约：`exportTasksCsv(tasks)`

- 位置：在 `domain.mjs` 中以**具名导出** `exportTasksCsv`，与既有纯函数同风格（不依赖 DOM / localStorage，可在浏览器与 Node.js 中运行）。
- 签名：`exportTasksCsv(tasks) -> string`。
- 入参：`tasks` 必须是任务数组。
- 返回：完整 CSV 字符串（含 BOM 前缀），**不修改入参**。
- 错误：校验失败抛 `ValidationError`（复用 `domain.mjs` 已导出的 `ValidationError`），不返回部分结果。

### 3.1 固定列顺序（表头）

表头固定为 7 个英文小写驼峰字段名，顺序不可变，**不随界面语言本地化**：

```
id,title,description,status,priority,createdAt,updatedAt
```

理由：与 `serializeTasks` 的字段顺序及 JSON 字段一一对应，便于机器校验。单元格内容规则：

- `status` 导出枚举原值 `todo|doing|done`，`priority` 导出 `low|medium|high`，**不替换为中文标签**。
- `createdAt` / `updatedAt` 导出 ISO 8601 字符串原值。
- `description` 为空时导出空单元格。
- 所有字段值一律按字符串处理。

### 3.2 输出结构：UTF-8 BOM + CRLF

- 字符串**第一个字符**必须是 BOM：`\uFEFF`（U+FEFF）。说明：这是字符串内的 BOM 字符；`app.mjs` 用 `Blob` 下载时应以 UTF-8 编码写入，使文件以字节 `EF BB BF` 开头。
- 每行以 `\r\n`（CRLF）结尾，包括表头行与最后一条记录行；即输出以 CRLF 结束。
- 等价算法：`'\uFEFF' + [表头行, ...每条记录行].map(line => line + '\r\n').join('')`。
- 不得用裸 `\n` 作为行分隔符（被引号包裹字段内部的换行除外，见 3.3）。

### 3.3 逗号 / 双引号 / 换行转义（RFC 4180）

对每个单元格字符串 `v`：

1. 若 `v` 含 `,`（逗号）、`"`（双引号）、`\r`（回车）或 `\n`（换行）中任意一个，用一对双引号包裹整段：`"` + 处理后的内容 + `"`。
2. 字段内容中的每个 `"` 替换为两个 `"`（`""`）。
3. 被包裹字段内的 `\r` / `\n` **原样保留**（不归一化、不删除），以便 Excel 还原多行描述。
4. 不含上述字符的字段不加引号。

示例：

| 原值 | CSV 单元格 |
| --- | --- |
| `a,b` | `"a,b"` |
| `a"b` | `"a""b"` |
| `第一行\n第二行` | `"第一行\n第二行"`（换行在引号内原样保留） |

### 3.4 公式注入防护（CSV Injection）

在 3.3 转义**之前**执行本步。对每个单元格字符串 `v`：

- 危险判定（满足任一即命中）：
  1. `v.trimStart()` 的首字符属于 `=`、`+`、`-`、`@` 之一；
  2. `v` 的首字符是 `\t`(U+0009)、`\r`(U+000D) 或 `\n`(U+000A)。
- 命中则在**原始值最前面**加一个 ASCII 单引号 `'`：即 `v = "'" + v`。
- 防护后的值再进入 3.3 的转义。

示例：

| 原值 | 结果单元格 |
| --- | --- |
| `=1+1` | `'=1+1` |
| `@SUM(A1:A2)` | `'@SUM(A1:A2)` |
| `- 待跟进` | `'- 待跟进` |
| `修复登录` | `修复登录`（不触发） |

说明：该前缀只出现在 CSV 文件中，不影响系统内任务数据；CSV 不用于导回，故不会污染存储。

### 3.5 空数组

`exportTasksCsv([])` 只导出表头行：

```
\uFEFFid,title,description,status,priority,createdAt,updatedAt\r\n
```

### 3.6 非法输入

- `tasks` 不是数组 → 抛 `ValidationError('exportTasksCsv 需要任务数组')`。
- 数组中任一元素不是合法任务对象（非对象、缺少合法 `id`、非法 `status`/`priority`）→ 抛 `ValidationError`，不返回部分结果。
- `title` 必须是字符串；`title` 为 `null`/`undefined` 或其他非字符串 → 抛 `ValidationError`。
- `description` 为 `null`/`undefined` 时**不抛错**：按空字符串处理，导出为空单元格（与 3.1「`description` 为空时导出空单元格」及 `normalizeDescription`、`serializeTasks` 的既有语义一致）。`description` 存在且为非字符串（如 number、boolean、object）→ 抛 `ValidationError`。
- 校验语义与 `domain.mjs` 既有 `ValidationError` / `assertTask` 保持一致。

## 4. UI 契约

1. `index.html`：在侧栏 `sidebar-foot` 中，紧邻「导出 JSON」新增按钮「导出 CSV」，建议 `id="export-csv-btn"`，复用 `.btn .btn-ghost .btn-block` 样式，与现有导出按钮一致，不引入新样式。
2. `app.mjs`：
   - 从 `domain.mjs` 具名引入 `exportTasksCsv`。
   - 提取共享函数（例如 `getVisibleTasks()`）返回与 `renderBoard()` 完全相同的筛选结果；`renderBoard()` 与 CSV 导出都调用它，确保口径一致。筛选条件固定为三元组：
     - `query: state.query`
     - `status: state.view === 'all' ? undefined : state.view`
     - `priority: state.priority === 'all' ? undefined : state.priority`
   - 「导出 CSV」点击：`const csv = exportTasksCsv(getVisibleTasks())`，用 `Blob([csv], { type: 'text/csv;charset=utf-8' })` + `URL.createObjectURL` + `<a download>` 下载，文件名 `tasks-YYYY-MM-DD.csv`（日期取当天 `new Date().toISOString().slice(0, 10)`）；下载后释放 URL，并用 toast 提示导出条数。
   - 现有「导出 JSON」「导入 JSON」逻辑**完全不变**：JSON 导出仍导出**全部** `state.tasks`（非筛选结果），JSON 导入仍整体替换。CSV 的加入不得影响二者。
3. 窄窗口（≤900px）下按钮可见、可点，沿用现有响应式样式。
4. 异常：导出失败用现有 `toast(..., 'error')` 提示，不静默失败。

## 5. 可验证验收项

1. `exportTasksCsv([])` 返回 BOM + 表头 + `\r\n`，仅一行。
2. 单条任务导出列顺序与 3.1 完全一致，`status/priority` 为枚举原值。
3. 逗号字段被双引号包裹；双引号字段双写；含换行描述被包裹且换行保留。
4. BOM 位于字符串首位；所有行以 CRLF 结尾，无裸 LF 行分隔符。
5. `=`、`+`、`-`、`@`、制表符/换行开头的值被前置 `'`；普通中文标题不受影响。
6. 非数组、含非法任务元素的数组均抛 `ValidationError`。
7. UI 导出 CSV 的行与当前「状态导航 + 搜索 + 优先级筛选」后的可见任务逐条一致。
8. JSON 导出/导入回归不变：JSON 导出仍为全部任务，非法 JSON 仍不覆盖旧数据。
9. 下载文件为 UTF-8 BOM，Excel/WPS 打开中文不乱码，危险前缀不执行公式。
10. ≤900px 窄窗口下「导出 CSV」按钮可用。

## 6. 不在本阶段范围

- 不改既有 6 个接口与任务字段。
- 不做 CSV 导入（CSV 不用于导回）。
- 不引入第三方库，不安装依赖。
- 本阶段未执行任何测试；测试结果与 UI 实测由 DeepSeek 测试在后续阶段给出，未执行项不得声称通过。

## 评审澄清（2026-11-27）

协调者采纳 WorkBuddy 的 C1 意见：description 为 null/undefined 时沿用既有领域语义，导出空单元格；其它非字符串类型抛 ValidationError。本条澄清取代第 3.6 节关于 description 非字符串的一概表述，title 仍严格要求字符串。
