# 離線任務看板（team-taskboard）

以原生 HTML / CSS / JavaScript ES Modules 實作的離線任務看板，無第三方依賴，資料存放在瀏覽器 localStorage，可完全離線使用。

## 執行

```bash
node server.mjs
```

開啟 <http://127.0.0.1:4179>。伺服器只監聽 `127.0.0.1:4179`，只提供目前目錄內的靜態檔案，並拒絕路徑穿越（越界請求回傳 403）。

環境需求：Node.js 18+（開發與驗證使用 Node.js 22）。

## 功能

- 新增 / 編輯 / 刪除任務
- 待辦 / 進行中 / 已完成三欄看板，卡片內一鍵切換狀態
- 高 / 中 / 低優先級，頂部可依優先級篩選
- 標題與描述關鍵字搜尋，搜尋與篩選可疊加
- 統計：全部任務、待辦、進行中、已完成、完成率
- localStorage 自動持久化；本機資料損毀時先備份原始內容再重置
- JSON 匯出 / 匯入；匯入失敗不會覆蓋現有資料
- 響應式版面，窄視窗下側欄折疊為頂部導覽、看板單欄排列
- 全站繁體中文介面文案（程式碼內文案為簡體，依原始需求）

## 檔案

| 檔案 | 說明 |
| --- | --- |
| `index.html` | 頁面結構 |
| `styles.css` | 樣式與響應式版面 |
| `app.mjs` | 介面渲染、互動、localStorage、匯入匯出 |
| `domain.mjs` | 純業務邏輯，不依賴 DOM，可單獨測試 |
| `server.mjs` | 本機靜態伺服器（127.0.0.1:4179，防路徑穿越） |
| `README.zh-CN.md` / `README.zh-TW.md` / `README.en.md` | 說明文件 |

## 任務欄位

```json
{
  "id": "0b7d6a2e-9f43-4d3a-8f1c-1d2b3c4d5e6f",
  "title": "完善登入頁錯誤提示",
  "description": "補充網路異常與密碼錯誤的文案",
  "status": "todo",
  "priority": "high",
  "createdAt": "2026-11-26T12:00:00.000Z",
  "updatedAt": "2026-11-26T12:00:00.000Z"
}
```

- `status`：`todo` | `doing` | `done`
- `priority`：`low` | `medium` | `high`
- `title`：去除前後空白後 1–100 個字元
- `createdAt` / `updatedAt`：可被 `Date.parse` 解析的日期字串（匯出為 ISO 8601）

## 領域介面約定（`domain.mjs`）

### `createTask(input)`

- `input` 必須是物件；`title` 必填且合法；`description` 預設為空字串
- `status` 預設 `todo`，`priority` 預設 `medium`；傳入非法值丟出 `ValidationError`
- 自動產生 `id`（UUID）、`createdAt`、`updatedAt`，忽略輸入中的同名字段
- 回傳新任務物件

### `updateTask(task, patch)`

- `task` 需包含合法的 `id` / `status` / `priority`，否則丟出錯誤
- 只接受 `title` / `description` / `status` / `priority`；`id` 與 `createdAt` 不會被修改
- 更新 `updatedAt`，回傳新物件，不修改傳入參數

### `filterTasks(tasks, { query, status, priority })`

- 回傳新陣列；`query` 對標題與描述做不分大小寫的包含比對
- `status` / `priority` 為 `''`、`'all'`、`null`、`undefined` 時不參與篩選
- 傳入其它非法列舉值丟出 `ValidationError`

### `getStats(tasks)`

回傳：

```js
{ total, todo, doing, done, completionRate }
```

`completionRate` 為 0–100 的整數百分比（無任務時為 0）。

### `parseImport(json)`

- 接受 JSON 字串；解析失敗、內容為空或不是陣列均丟出錯誤
- 每筆記錄都必須包含合法的 `id`、`title`、`description`（可省略為空字串）、`status`、`priority`、`createdAt`、`updatedAt`
- `id` 必須為非空字串且全域唯一，重複即丟出錯誤
- 任一筆不合法則整體失敗，不回傳部分結果；介面層只在成功後才替換現有資料

### `serializeTasks(tasks)`

回傳格式化 JSON 陣列字串，可被 `parseImport` 原樣匯入。

### `ValidationError`

驗證失敗統一丟出 `ValidationError`（`error.name === 'ValidationError'`，附 `field` 屬性），訊息為中文。

## 匯入匯出格式

- 匯出檔案為任務物件陣列，檔名形如 `tasks-2026-11-26.json`
- 匯入使用相同格式；成功後取代目前全部任務，失敗則保留原資料並提示原因

## 邊界說明

- `domain.test.mjs` 由測試方（DeepSeek）負責，本倉庫不含測試檔案
- 直接以 file:// 開啟 `index.html` 時 ES Module 與 localStorage 行為受限，請透過 `server.mjs` 存取
