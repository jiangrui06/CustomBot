# 離線任務看板 · 匯出 CSV 功能規格

> 階段：三成員真實協作第二輪 · 第一階段（需求與介面約定）
> 負責人：WorkBuddy 評審
> 狀態：僅規格文件；未改業務程式碼與測試檔案，未執行任何測試。

## 1. 目標與範圍

為現有離線任務看板新增「匯出 CSV」。複用已落盤的 `domain.mjs` / `app.mjs` / `index.html`，不引入依賴、不安裝任何東西，僅在專案目錄 `D:/CustomBot/projects/team-taskboard` 內改動。

關鍵約束：

- CSV 僅用於匯出給人閱讀、給試算表軟體開啟，**不用於匯回系統**。
- JSON 匯入匯出保持不變、互不干擾。
- CSV 匯出的是**当前篩選結果**，即看板上此刻可見的任務（所見即所匯）。

## 2. 職責分工與檔案歸屬（禁止同時改同一檔案）

| 檔案 | 負責人 | 本輪改動 |
| --- | --- | --- |
| `CSV-SPEC.zh-CN.md` / `.zh-TW.md` / `.en.md` | WorkBuddy 評審 | 本階段新增（已完成） |
| `domain.mjs` | Trae 開發 | 新增具名匯出 `exportTasksCsv(tasks)`；不改既有 6 個介面 |
| `app.mjs` | Trae 開發 | 引入 `exportTasksCsv`；提取共用可見任務篩選；新增 CSV 下載事件 |
| `index.html` | Trae 開發 | 側欄新增「匯出 CSV」按鈕 |
| `styles.css` | Trae 開發 | 僅當複用現有 `.btn .btn-ghost` 不足時才改（建議不改） |
| `domain.test.mjs` 或新增 CSV 測試檔案 | DeepSeek 測試 | 獨立編寫 CSV 測試，不改業務檔案 |
| `CSV-TEST-REPORT.*` | DeepSeek 測試 | 獨立測試報告 |

## 3. 介面約定：`exportTasksCsv(tasks)`

- 位置：在 `domain.mjs` 中以**具名匯出** `exportTasksCsv`，與既有純函式同風格（不依賴 DOM / localStorage，可在瀏覽器與 Node.js 中執行）。
- 簽章：`exportTasksCsv(tasks) -> string`。
- 入參：`tasks` 必須是任務陣列。
- 回傳：完整 CSV 字串（含 BOM 前綴），**不修改入參**。
- 錯誤：驗證失敗拋出 `ValidationError`（複用 `domain.mjs` 已匯出的 `ValidationError`），不回傳部分結果。

### 3.1 固定欄順序（表頭）

表頭固定為 7 個英文小寫駝峰欄位名，順序不可變，**不隨介面語言在地化**：

```
id,title,description,status,priority,createdAt,updatedAt
```

理由：與 `serializeTasks` 的欄位順序及 JSON 欄位一一對應，便於機器驗證。儲存格內容規則：

- `status` 匯出列舉原值 `todo|doing|done`，`priority` 匯出 `low|medium|high`，**不替換為中文標籤**。
- `createdAt` / `updatedAt` 匯出 ISO 8601 字串原值。
- `description` 為空時匯出空儲存格。
- 所有欄位值一律按字串處理。

### 3.2 輸出結構：UTF-8 BOM + CRLF

- 字串**第一個字元**必須是 BOM：`\uFEFF`（U+FEFF）。說明：這是字串內的 BOM 字元；`app.mjs` 用 `Blob` 下載時應以 UTF-8 編碼寫入，使檔案以位元組 `EF BB BF` 開頭。
- 每行以 `\r\n`（CRLF）結尾，包括表頭列與最後一筆記錄列；即輸出以 CRLF 結束。
- 等價演算法：`'\uFEFF' + [表頭列, ...每筆記錄列].map(line => line + '\r\n').join('')`。
- 不得用裸露的 `\n` 作為行分隔（被引號包裹欄位內部的換行除外，見 3.3）。

### 3.3 逗號 / 雙引號 / 換行跳脫（RFC 4180）

對每個儲存格字串 `v`：

1. 若 `v` 含 `,`（逗號）、`"`（雙引號）、`\r`（歸位）或 `\n`（換行）中任一項，用一對雙引號包裹整段：`"` + 處理後的內容 + `"`。
2. 欄位內容中的每個 `"` 替換為兩個 `"`（`""`）。
3. 被包裹欄位內的 `\r` / `\n` **原樣保留**（不正規化、不刪除），以便 Excel 還原多行描述。
4. 不含上述字元的欄位不加引號。

範例：

| 原值 | CSV 儲存格 |
| --- | --- |
| `a,b` | `"a,b"` |
| `a"b` | `"a""b"` |
| `第一行\n第二行` | `"第一行\n第二行"`（換行在引號內原樣保留） |

### 3.4 公式注入防護（CSV Injection）

在 3.3 跳脫**之前**執行本步驟。對每個儲存格字串 `v`：

- 危險判定（滿足任一即命中）：
  1. `v.trimStart()` 的首字元屬於 `=`、`+`、`-`、`@` 之一；
  2. `v` 的首字元是 `\t`(U+0009)、`\r`(U+000D) 或 `\n`(U+000A)。
- 命中則在**原始值最前面**加一個 ASCII 單引號 `'`：即 `v = "'" + v`。
- 防護後的值再進入 3.3 的跳脫。

範例：

| 原值 | 結果儲存格 |
| --- | --- |
| `=1+1` | `'=1+1` |
| `@SUM(A1:A2)` | `'@SUM(A1:A2)` |
| `- 待跟進` | `'- 待跟進` |
| `修復登入` | `修復登入`（不觸發） |

說明：該前綴只出現在 CSV 檔案中，不影響系統內任務資料；CSV 不用於匯回，故不會污染儲存。

### 3.5 空陣列

`exportTasksCsv([])` 只匯出表頭列：

```
\uFEFFid,title,description,status,priority,createdAt,updatedAt\r\n
```

### 3.6 非法輸入

- `tasks` 不是陣列 → 拋出 `ValidationError('exportTasksCsv 需要任務陣列')`。
- 陣列中任一元素不是合法任務物件（非物件、缺少合法 `id`、非法 `status`/`priority`）→ 拋出 `ValidationError`，不回傳部分結果。
- `title` 必須是字串；`title` 為 `null`/`undefined` 或其他非字串 → 拋出 `ValidationError`。
- `description` 為 `null`/`undefined` 時**不拋錯**：按空字串處理，匯出為空儲存格（與 3.1「`description` 為空時匯出空儲存格」及 `normalizeDescription`、`serializeTasks` 的既有語意一致）。`description` 存在且為非字串（如 number、boolean、object）→ 拋出 `ValidationError`。
- 驗證語意與 `domain.mjs` 既有 `ValidationError` / `assertTask` 保持一致。

## 4. UI 約定

1. `index.html`：在側欄 `sidebar-foot` 中，緊鄰「匯出 JSON」新增按鈕「匯出 CSV」，建議 `id="export-csv-btn"`，複用 `.btn .btn-ghost .btn-block` 樣式，與現有匯出按鈕一致，不引入新樣式。
2. `app.mjs`：
   - 從 `domain.mjs` 具名引入 `exportTasksCsv`。
   - 提取共用函式（例如 `getVisibleTasks()`）回傳與 `renderBoard()` 完全相同的篩選結果；`renderBoard()` 與 CSV 匯出都呼叫它，確保口徑一致。篩選條件固定為三元組：
     - `query: state.query`
     - `status: state.view === 'all' ? undefined : state.view`
     - `priority: state.priority === 'all' ? undefined : state.priority`
   - 「匯出 CSV」點擊：`const csv = exportTasksCsv(getVisibleTasks())`，用 `Blob([csv], { type: 'text/csv;charset=utf-8' })` + `URL.createObjectURL` + `<a download>` 下載，檔名 `tasks-YYYY-MM-DD.csv`（日期取當天 `new Date().toISOString().slice(0, 10)`）；下載後釋放 URL，並以 toast 提示匯出筆數。
   - 現有「匯出 JSON」「匯入 JSON」邏輯**完全不變**：JSON 匯出仍匯出**全部** `state.tasks`（非篩選結果），JSON 匯入仍整體替換。CSV 的加入不得影響二者。
3. 窄視窗（≤900px）下按鈕可見、可點，沿用現有響應式樣式。
4. 異常：匯出失敗用現有 `toast(..., 'error')` 提示，不靜默失敗。

## 5. 可驗證驗收項

1. `exportTasksCsv([])` 回傳 BOM + 表頭 + `\r\n`，僅一列。
2. 單一任務匯出欄順序與 3.1 完全一致，`status/priority` 為列舉原值。
3. 逗號欄位被雙引號包裹；雙引號欄位雙寫；含換行描述被包裹且換行保留。
4. BOM 位於字串首位；所有列以 CRLF 結尾，無裸 LF 行分隔。
5. `=`、`+`、`-`、`@`、定位字元/換行開頭的值被前置 `'`；普通中文標題不受影響。
6. 非陣列、含非法任務元素的陣列均拋出 `ValidationError`。
7. UI 匯出 CSV 的列與當前「狀態導覽 + 搜尋 + 優先級篩選」後的可見任務逐筆一致。
8. JSON 匯出/匯入回歸不變：JSON 匯出仍為全部任務，非法 JSON 仍不覆蓋舊資料。
9. 下載檔案為 UTF-8 BOM，Excel/WPS 開啟中文不亂碼，危險前綴不執行公式。
10. ≤900px 窄視窗下「匯出 CSV」按鈕可用。

## 6. 不在本階段範圍

- 不改既有 6 個介面與任務欄位。
- 不做 CSV 匯入（CSV 不用於匯回）。
- 不引入第三方函式庫，不安裝依賴。
- 本階段未執行任何測試；測試結果與 UI 實測由 DeepSeek 測試在後續階段給出，未執行項不得聲稱通過。

## 評審澄清（2026-11-27）

協調者採納 WorkBuddy 的 C1 意見：description 為 null/undefined 時沿用既有領域語義，匯出空儲存格；其他非字串型別拋出 ValidationError。本條取代第 3.6 節關於 description 非字串的一概表述，title 仍嚴格要求字串。
