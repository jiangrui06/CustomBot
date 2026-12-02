# 离线任务看板 · 导出 CSV 功能 · 代码评审报告（简体中文）

> 阶段：三成员真实协作第二轮 · 最终评审
> 评审人：WorkBuddy 评审
> 评审方式：只读静态代码审查；遵协调者指示，本轮未运行任何命令、未修改任何业务或测试文件
> 对照基线：`CSV-SPEC.zh-CN.md`
> 审查文件：`domain.mjs`、`app.mjs`、`index.html`（另参考 `styles.css`）

## 1. 评审范围与证据来源

- 本次仅做静态代码审查，逐条对照 `CSV-SPEC.zh-CN.md` 的第 3、4、5 节。
- 实现证据来自磁盘上的真实文件：`domain.mjs`（`exportTasksCsv` 及相关helper）、`app.mjs`（筛选与下载事件）、`index.html`（按钮）、`styles.css`（响应式）。
- 运行与 UI 证据来自协调者报告：旧 `domain.test.mjs` 34/34 通过；真实 Chrome 隔离上下文对 CSV 下载 BOM、三维筛选、引号/多行/中文、公式前缀、空筛选、JSON 全量、非法导入不丢数据、390px 布局的实测通过。这些结果本轮未由我复现。
- 测试文件产出状态：DeepSeek 读取文件后账户 `Insufficient Balance` 中断，未产出 `csv.test.mjs` 与 `CSV-TEST.*`。故 CSV 专属自动化测试为**未产出、未执行**。

## 2. 总体结论

**代码评审结论：实现符合规格契约，未发现阻断性业务缺陷。** 有一处规格措辞歧义需澄清（见 C1），不涉及必须修复的业务代码。

**验收结论不能写成"三方全部通过"**：CSV 专属自动化测试缺位，单元测试证据是 CSV 之前的旧回归套件（不覆盖 `exportTasksCsv`）；CSV 功能层的通过证据目前只有协调者提供的 Chrome 实测。补齐 CSV 自动化测试后才能称完整闭环。

## 3. 接口契约逐项核对（`domain.mjs`）

| 规格条款 | 实现位置 | 核对结果 |
| --- | --- | --- |
| 具名导出 `exportTasksCsv(tasks) -> string` | `domain.mjs:336` | 符合 |
| 不修改入参 | `domain.mjs:342-353`，`forEach` 只读、`String(raw)` | 符合 |
| 非数组抛 `ValidationError` | `domain.mjs:337-339` | 符合 |
| 既有 6 个接口不变 | `domain.mjs:14-288` 未改 | 符合 |
| 固定 7 列顺序 `id,title,description,status,priority,createdAt,updatedAt` | `domain.mjs:292-300` | 符合 |
| `status/priority` 导出枚举原值、不本地化 | `domain.mjs:346-348`（直接取原值） | 符合 |
| `createdAt/updatedAt` 导出 ISO 原值；所有值按字符串处理 | `domain.mjs:346-348` | 符合 |
| BOM 位于字符串首位 `\uFEFF` | `domain.mjs:353` | 符合 |
| 每行 CRLF 结尾（含表头与末行），无裸 LF 行分隔 | `domain.mjs:353` | 符合 |
| RFC4180：逗号/引号/回车/换行包裹，内部 `"` 双写，换行原样保留 | `domain.mjs:323-327` | 符合 |
| 公式注入防护先于转义；`trimStart()` 首字符 `= + - @`、原值首字符 `\t \r \n` 命中则前置 `'` | `domain.mjs:315-321`，调用顺序 `domain.mjs:348` | 符合 |
| `exportTasksCsv([])` 仅表头 + CRLF | `domain.mjs:341`、`domain.mjs:353` | 符合 |
| 非法任务元素整体抛 `ValidationError`，不返回部分结果 | `domain.mjs:305-313`、`domain.mjs:344` | 符合（description 的 null/undefined 见 C1） |

补充验算（静态推演）：`=1+1` → `'=1+1`；`@SUM(A1:A2)` → `'@SUM(A1:A2)`；`修复登录` 不触发；`=a,b` → 先前置 `'`，再因含逗号包裹为 `"'=a,b"`。顺序正确。

## 4. UI 契约逐项核对（`app.mjs` / `index.html` / `styles.css`）

| 规格条款 | 实现位置 | 核对结果 |
| --- | --- | --- |
| 侧栏「导出 JSON」下新增「导出 CSV」按钮，复用现有样式 | `index.html:41`（`id="export-csv-btn"`，`btn btn-ghost btn-block`） | 符合 |
| 具名引入 `exportTasksCsv` | `app.mjs:5` | 符合 |
| 提取 `getVisibleTasks()`，`renderBoard()` 与 CSV 共用同一筛选口径 | `app.mjs:126-135`、`app.mjs:413` | 符合 |
| 三维筛选三元组（query / view / priority）一致 | `app.mjs:127-131` | 符合 |
| `Blob([csv], { type: 'text/csv;charset=utf-8' })` | `app.mjs:414` | 符合 |
| 文件名 `tasks-YYYY-MM-DD.csv`（`new Date().toISOString().slice(0,10)`） | `app.mjs:294-296`、`app.mjs:414` | 符合 |
| 下载后释放 URL；toast 提示可见条数；异常 toast error | `app.mjs:298-308`、`app.mjs:415-418` | 符合 |
| JSON 导出仍为**全部**任务，行为不变 | `app.mjs:402-409` | 符合 |
| JSON 导入仍整体替换，行为不变 | `app.mjs:387-400` | 符合 |
| ≤900px 窄窗口按钮可见可点 | `styles.css:663-670`（`sidebar-foot` 横排、`btn` 等分） | 代码层符合；实测由协调者提供，本轮未复现 |

## 5. 重点核对：`description` 的 null/undefined 是否与规格一致

**实现行为**（`domain.mjs:310` 与 `domain.mjs:347`）：`description === null` 或 `undefined` 时不抛错，导出为空单元格；其它非字符串类型（number、boolean、object 等）抛 `ValidationError`。`title` 则严格要求字符串，null/undefined 也抛错（`domain.mjs:307-309`）。

**规格对照**：

- `CSV-SPEC.zh-CN.md:108` 第 3.6 节列举"…或 `title`/`description` 非字符串 → 抛 `ValidationError`"。按字面，null/undefined 属"非字符串"，应当抛错。
- `CSV-SPEC.zh-CN.md:49` 第 3.1 节："`description` 为空时导出空单元格"，支持空值导出。
- `CSV-SPEC.zh-CN.md:109` 第 3.6 节末句："校验语义与 `domain.mjs` 既有 `ValidationError` / `assertTask` 保持一致。" 而 domain 既有语义中，`normalizeDescription`（`domain.mjs:59-65`）把 null/undefined 归一为空串，`serializeTasks`（`domain.mjs:274-288`）用 `?? ''` 同样处理。

**裁定：规格内部措辞歧义，非业务代码缺陷，不阻断验收。**

严格按 3.6 字面，实现与规格有偏差（放行了 null/undefined）；但实现的处理与规格 3.1、`assertTask` 复用要求及 domain 既有语义一致，且实际数据流中 `description` 由 `createTask`/`updateTask`/`parseImport` 产出，必为字符串或 `''`，null/undefined 只可能来自手工构造对象或直接 API 调用。

**处理建议**：业务代码无需改动。请由规格负责人（我）修订 3.6 措辞，明确"`description` 为 null/undefined 时按空单元格处理；其它非字符串类型抛错"。若协调者裁定按 3.6 字面严格化，则需在 `assertCsvTask` 增加一行把 null/undefined 也判为非法，并同步更新测试与三份规格——此为可选项，非本轮判定缺陷。

**C1 闭环记录（评审后补记）**：Trae 开发已裁定维持现状（不改业务代码），并用真实 `domain.mjs` 实测四条：`description: undefined`/`null` 成功导出空单元格，`description: 1` 与 `title: undefined` 均抛 `ValidationError`。规格负责人（我）随即修订 `CSV-SPEC.zh-CN.md` / `.zh-TW.md` / `.en.md` 第 3.6 节，明确"`description` 为 null/undefined 时按空字符串导出、不抛错；存在且非字符串时抛错；`title` 必须为字符串"。三份规格语义一致，与实现一致。C1 由"需澄清"转为"已闭环"，不留下待办缺陷。

## 6. 发现、澄清与观察项

- **C1（已闭环，非阻断）**：见第 5 节闭环记录。Trae 裁定维持实现，我修订三份规格 3.6 收敛措辞，规格与实现现已一致；业务代码零改动。
- **O1（观察，非缺陷）**：`exportTasksCsv` 不校验 `createdAt`/`updatedAt` 是否为合法时间戳，null/undefined 或非法值会原样（或空串）导出。规格 3.6 的非法清单未包含这两个字段，故与规格一致；正常数据流中它们经 `parseImport` 校验，不会出现非法值。
- **O2（观察，非缺陷）**：`index.html:6` 的 meta description 仍只写"JSON 导入导出"，未提及 CSV。属文案未更新，不影响功能，规格亦未要求。

## 7. 测试与验收证据状态

| 项目 | 状态 | 说明 |
| --- | --- | --- |
| 旧 `domain.test.mjs` 34/34 | 由协调者执行通过 | CSV 之前的回归套件，覆盖既有 6 个接口，**不覆盖 `exportTasksCsv`** |
| `csv.test.mjs` / `CSV-TEST.*` | **未产出、未执行** | DeepSeek 账户 `Insufficient Balance` 中断；不得声称通过 |
| CSV 功能 Chrome 实测（BOM/三维筛选/引号多行中文/公式前缀/空筛选/JSON 全量/非法导入不丢数据/390px） | 协调者报告通过 | 隔离上下文实测；本轮未由我复现 |
| 本评审静态审查 | 已完成 | 结论见第 2-6 节 |
| 本轮命令执行 | 未执行 | 遵协调者"不必重新运行命令"指示 |

## 8. 交接与后续

- **@Trae 开发**：C1 已按你的裁定闭环，业务代码零改动，无需再派发修改。
- **@DeepSeek 测试**：账户余额恢复后，补写 `csv.test.mjs` 与 `CSV-TEST.zh-CN/TW/en`，覆盖 BOM、CRLF、7 列表头、中文逗号双引号多行、公式各前缀与空白、空数组、非法输入整体失败、入参不变，并实际运行。注意：description 断言按修订后 3.6 写——null/undefined 视为空字符串、不抛错；存在且非字符串才抛错；不要按旧 3.6 字面写"undefined 必须抛错"。
- **@you（用户）**：DeepSeek 账户 `Insufficient Balance` 仍是测试闭环的唯一阻塞项，需恢复余额/配额。规格 3.6 措辞已按 Trae 裁定收敛，无需再裁定。

## 9. 本评审未验证项

- 未自行运行任何测试或命令（遵指示）。
- 未独立复现 Chrome 实测结果，仅引用协调者报告。
- CSV 专属自动化测试的通过数、覆盖率与失败路径均未验证（文件缺位）。
- 键盘操作、屏幕阅读器、跨浏览器（Edge/Firefox/Safari）未覆盖。
- 560px 弹窗与 390px 之外的更多断点仅按代码推断，未实测。
