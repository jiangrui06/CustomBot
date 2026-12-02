# 离线任务看板（team-taskboard）

原生 HTML / CSS / JavaScript ES Modules 实现的离线任务看板，无第三方依赖，数据保存在浏览器 localStorage，可完全断网使用。

## 运行

```bash
node server.mjs
```

打开 <http://127.0.0.1:4179>。服务器只监听 `127.0.0.1:4179`，只提供当前目录内的静态文件，拒绝路径穿越（越界请求返回 403）。

环境要求：Node.js 18+（开发与验证使用 Node.js 22）。

## 功能

- 新增 / 编辑 / 删除任务
- 待办 / 进行中 / 已完成三列看板，卡片内一键流转状态
- 高 / 中 / 低优先级，顶部可按优先级筛选
- 标题与描述关键词搜索，搜索与筛选可叠加
- 统计：全部任务、待办、进行中、已完成、完成率
- localStorage 自动持久化；本地数据损坏时先备份原始内容再重置
- JSON 导出 / 导入；导入失败不会覆盖现有数据
- 响应式布局，窄窗口下侧栏折叠为顶部导航、看板单列排列
- 全站简体中文

## 文件

| 文件 | 说明 |
| --- | --- |
| `index.html` | 页面结构 |
| `styles.css` | 样式与响应式布局 |
| `app.mjs` | 界面渲染、交互、localStorage、导入导出 |
| `domain.mjs` | 纯业务逻辑，不依赖 DOM，可单独测试 |
| `server.mjs` | 本地静态服务器（127.0.0.1:4179，防路径穿越） |
| `README.zh-CN.md` / `README.zh-TW.md` / `README.en.md` | 说明文档 |

## 任务字段

```json
{
  "id": "0b7d6a2e-9f43-4d3a-8f1c-1d2b3c4d5e6f",
  "title": "完善登录页错误提示",
  "description": "补充网络异常与密码错误的文案",
  "status": "todo",
  "priority": "high",
  "createdAt": "2026-11-26T12:00:00.000Z",
  "updatedAt": "2026-11-26T12:00:00.000Z"
}
```

- `status`：`todo` | `doing` | `done`
- `priority`：`low` | `medium` | `high`
- `title`：去除首尾空白后 1–100 个字符
- `createdAt` / `updatedAt`：可被 `Date.parse` 解析的日期字符串（导出为 ISO 8601）

## 领域接口约定（`domain.mjs`）

### `createTask(input)`

- `input` 必须是对象；`title` 必填且合法；`description` 缺省为空字符串
- `status` 缺省为 `todo`，`priority` 缺省为 `medium`；传入非法值抛 `ValidationError`
- 自动生成 `id`（UUID）、`createdAt`、`updatedAt`；忽略输入中的同名字段
- 返回新任务对象

### `updateTask(task, patch)`

- `task` 需包含合法的 `id` / `status` / `priority`，否则抛错
- 只接受 `title` / `description` / `status` / `priority`；`id` 与 `createdAt` 不会被修改
- 刷新 `updatedAt`，返回新对象，不修改入参

### `filterTasks(tasks, { query, status, priority })`

- 返回新数组；`query` 对标题与描述做不区分大小写的包含匹配
- `status` / `priority` 为 `''`、`'all'`、`null`、`undefined` 时不参与筛选
- 传入其它非法枚举值抛 `ValidationError`

### `getStats(tasks)`

返回：

```js
{ total, todo, doing, done, completionRate }
```

`completionRate` 为 0–100 的整数百分比（无任务时为 0）。

### `parseImport(json)`

- 接受 JSON 字符串；解析失败、内容为空或不是数组均抛错
- 每条记录都必须包含合法的 `id`、`title`、`description`（可缺省为空串）、`status`、`priority`、`createdAt`、`updatedAt`
- `id` 必须为非空字符串且全局唯一，重复即抛错
- 任一条不合法则整体失败，不返回部分结果；界面层只有在成功后才会替换现有数据

### `serializeTasks(tasks)`

返回格式化 JSON 数组字符串，可被 `parseImport` 原样导入。

### `ValidationError`

校验失败统一抛 `ValidationError`（`error.name === 'ValidationError'`，并带 `field` 属性），消息为中文。

## 导入导出格式

- 导出文件为任务对象数组，文件名形如 `tasks-2026-11-26.json`
- 导入使用同一格式；导入成功后替换当前全部任务，失败则保留原数据并提示原因

## 边界说明

- `domain.test.mjs` 由测试方（DeepSeek）负责，本仓库不包含测试文件
- 浏览器直接打开 `index.html`（file://）时 ES Module 与 localStorage 行为受限，请通过 `server.mjs` 访问
