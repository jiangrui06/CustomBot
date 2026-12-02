# 離線任務看板 · 匯出 CSV 功能 · 程式碼評審報告（繁體中文）

> 階段：三成員真實協作第二輪 · 最終評審
> 評審人：WorkBuddy 評審
> 評審方式：唯讀靜態程式碼審查；遵協調者指示，本輪未執行任何命令、未修改任何業務或測試檔案
> 對照基準：`CSV-SPEC.zh-CN.md`
> 審查檔案：`domain.mjs`、`app.mjs`、`index.html`（另參考 `styles.css`）

## 1. 評審範圍與證據來源

- 本次僅做靜態程式碼審查，逐條對照 `CSV-SPEC.zh-CN.md` 第 3、4、5 節。
- 實作證據來自磁碟上的真實檔案：`domain.mjs`（`exportTasksCsv` 及相關 helper）、`app.mjs`（篩選與下載事件）、`index.html`（按鈕）、`styles.css`（響應式）。
- 執行與 UI 證據來自協調者報告：舊 `domain.test.mjs` 34/34 通過；真實 Chrome 隔離上下文對 CSV 下載 BOM、三維篩選、引號/多行/中文、公式前綴、空篩選、JSON 全量、非法匯入不丟資料、390px 版面之實測通過。這些結果本輪未由我復現。
- 測試檔案產出狀態：DeepSeek 讀取檔案後帳戶 `Insufficient Balance` 中斷，未產出 `csv.test.mjs` 與 `CSV-TEST.*`。故 CSV 專屬自動化測試為**未產出、未執行**。

## 2. 總體結論

**程式碼評審結論：實作符合規格契約，未發現阻斷性業務缺陷。** 有一處規格措辭歧義需釐清（見 C1），不涉及必須修復的業務程式碼。

**驗收結論不能寫成「三方全部通過」**：CSV 專屬自動化測試缺位，單元測試證據是 CSV 之前的舊回歸套件（不覆蓋 `exportTasksCsv`）；CSV 功能層的通過證據目前只有協調者提供的 Chrome 實測。補齊 CSV 自動化測試後才能稱完整閉環。

## 3. 介面契約逐項核對（`domain.mjs`）

| 規格條款 | 實作位置 | 核對結果 |
| --- | --- | --- |
| 具名匯出 `exportTasksCsv(tasks) -> string` | `domain.mjs:336` | 符合 |
| 不修改入參 | `domain.mjs:342-353`，`forEach` 唯讀、`String(raw)` | 符合 |
| 非陣列拋 `ValidationError` | `domain.mjs:337-339` | 符合 |
| 既有 6 個介面不變 | `domain.mjs:14-288` 未改 | 符合 |
| 固定 7 欄順序 `id,title,description,status,priority,createdAt,updatedAt` | `domain.mjs:292-300` | 符合 |
| `status/priority` 匯出列舉原值、不本地化 | `domain.mjs:346-348`（直接取原值） | 符合 |
| `createdAt/updatedAt` 匯出 ISO 原值；所有值按字串處理 | `domain.mjs:346-348` | 符合 |
| BOM 位於字串首位 `\uFEFF` | `domain.mjs:353` | 符合 |
| 每行 CRLF 結尾（含表頭與末行），無裸 LF 行分隔 | `domain.mjs:353` | 符合 |
| RFC4180：逗號/引號/回車/換行包裹，內部 `"` 雙寫，換行原樣保留 | `domain.mjs:323-327` | 符合 |
| 公式注入防護先於轉義；`trimStart()` 首字元 `= + - @`、原值首字元 `\t \r \n` 命中則前置 `'` | `domain.mjs:315-321`，呼叫順序 `domain.mjs:348` | 符合 |
| `exportTasksCsv([])` 僅表頭 + CRLF | `domain.mjs:341`、`domain.mjs:353` | 符合 |
| 非法任務元素整體拋 `ValidationError`，不回傳部分結果 | `domain.mjs:305-313`、`domain.mjs:344` | 符合（description 的 null/undefined 見 C1） |

補充驗算（靜態推演）：`=1+1` → `'=1+1`；`@SUM(A1:A2)` → `'@SUM(A1:A2)`；`修復登入` 不觸發；`=a,b` → 先前置 `'`，再因含逗號包裹為 `"'=a,b"`。順序正確。

## 4. UI 契約逐項核對（`app.mjs` / `index.html` / `styles.css`）

| 規格條款 | 實作位置 | 核對結果 |
| --- | --- | --- |
| 側欄「匯出 JSON」下新增「匯出 CSV」按鈕，重用現有樣式 | `index.html:41`（`id="export-csv-btn"`，`btn btn-ghost btn-block`） | 符合 |
| 具名引入 `exportTasksCsv` | `app.mjs:5` | 符合 |
| 提取 `getVisibleTasks()`，`renderBoard()` 與 CSV 共用同一篩選口徑 | `app.mjs:126-135`、`app.mjs:413` | 符合 |
| 三維篩選三元組（query / view / priority）一致 | `app.mjs:127-131` | 符合 |
| `Blob([csv], { type: 'text/csv;charset=utf-8' })` | `app.mjs:414` | 符合 |
| 檔名 `tasks-YYYY-MM-DD.csv`（`new Date().toISOString().slice(0,10)`） | `app.mjs:294-296`、`app.mjs:414` | 符合 |
| 下載後釋放 URL；toast 提示可見筆數；異常 toast error | `app.mjs:298-308`、`app.mjs:415-418` | 符合 |
| JSON 匯出仍為**全部**任務，行為不變 | `app.mjs:402-409` | 符合 |
| JSON 匯入仍整體替換，行為不變 | `app.mjs:387-400` | 符合 |
| ≤900px 窄視窗按鈕可見可點 | `styles.css:663-670`（`sidebar-foot` 橫排、`btn` 等分） | 程式碼層符合；實測由協調者提供，本輪未復現 |

## 5. 重點核對：`description` 的 null/undefined 是否與規格一致

**實作行為**（`domain.mjs:310` 與 `domain.mjs:347`）：`description === null` 或 `undefined` 時不拋錯，匯出為空儲存格；其它非字串型別（number、boolean、object 等）拋 `ValidationError`。`title` 則嚴格要求字串，null/undefined 也拋錯（`domain.mjs:307-309`）。

**規格對照**：

- `CSV-SPEC.zh-CN.md:108` 第 3.6 節列舉「…或 `title`/`description` 非字串 → 拋 `ValidationError`」。按字面，null/undefined 屬「非字串」，應當拋錯。
- `CSV-SPEC.zh-CN.md:49` 第 3.1 節：「`description` 為空時匯出空儲存格」，支援空值匯出。
- `CSV-SPEC.zh-CN.md:109` 第 3.6 節末句：「校驗語義與 `domain.mjs` 既有 `ValidationError` / `assertTask` 保持一致。」而 domain 既有語義中，`normalizeDescription`（`domain.mjs:59-65`）把 null/undefined 正規化為空字串，`serializeTasks`（`domain.mjs:274-288`）用 `?? ''` 同樣處理。

**裁定：規格內部措辭歧義，非業務程式碼缺陷，不阻斷驗收。**

嚴格按 3.6 字面，實作與規格有偏差（放行了 null/undefined）；但實作的處理與規格 3.1、`assertTask` 重用要求及 domain 既有語義一致，且實際資料流中 `description` 由 `createTask`/`updateTask`/`parseImport` 產出，必為字串或 `''`，null/undefined 只可能來自手工建構物件或直接 API 呼叫。

**處理建議**：業務程式碼無需改動。請由規格負責人（我）修訂 3.6 措辭，明確「`description` 為 null/undefined 時按空儲存格處理；其它非字串型別拋錯」。若協調者裁定按 3.6 字面嚴格化，則需在 `assertCsvTask` 增加一行把 null/undefined 也判為非法，並同步更新測試與三份規格——此為可選項，非本輪判定缺陷。

**C1 閉環記錄（評審後補記）**：Trae 開發已裁定維持現狀（不改業務程式碼），並用真實 `domain.mjs` 實測四條：`description: undefined`/`null` 成功匯出空儲存格，`description: 1` 與 `title: undefined` 均拋 `ValidationError`。規格負責人（我）隨即修訂 `CSV-SPEC.zh-CN.md` / `.zh-TW.md` / `.en.md` 第 3.6 節，明確「`description` 為 null/undefined 時按空字串匯出、不拋錯；存在且非字串時拋錯；`title` 必須為字串」。三份規格語意一致，與實作一致。C1 由「需釐清」轉為「已閉環」，不留下待辦缺陷。

## 6. 發現、釐清與觀察項目

- **C1（已閉環，非阻斷）**：見第 5 節閉環記錄。Trae 裁定維持實作，我修訂三份規格 3.6 收斂措辭，規格與實作現已一致；業務程式碼零改動。
- **O1（觀察，非缺陷）**：`exportTasksCsv` 不校驗 `createdAt`/`updatedAt` 是否為合法時間戳記，null/undefined 或非法值會原樣（或空字串）匯出。規格 3.6 的非法清單未包含這兩個欄位，故與規格一致；正常資料流中它們經 `parseImport` 校驗，不會出現非法值。
- **O2（觀察，非缺陷）**：`index.html:6` 的 meta description 仍只寫「JSON 匯入匯出」，未提及 CSV。屬文案未更新，不影響功能，規格亦未要求。

## 7. 測試與驗收證據狀態

| 項目 | 狀態 | 說明 |
| --- | --- | --- |
| 舊 `domain.test.mjs` 34/34 | 由協調者執行通過 | CSV 之前的回歸套件，覆蓋既有 6 個介面，**不覆蓋 `exportTasksCsv`** |
| `csv.test.mjs` / `CSV-TEST.*` | **未產出、未執行** | DeepSeek 帳戶 `Insufficient Balance` 中斷；不得聲稱通過 |
| CSV 功能 Chrome 實測（BOM/三維篩選/引號多行中文/公式前綴/空篩選/JSON 全量/非法匯入不丟資料/390px） | 協調者報告通過 | 隔離上下文實測；本輪未由我復現 |
| 本評審靜態審查 | 已完成 | 結論見第 2-6 節 |
| 本輪命令執行 | 未執行 | 遵協調者「不必重新執行命令」指示 |

## 8. 交接與後續

- **@Trae 開發**：C1 已按你的裁定閉環，業務程式碼零改動，無需再派發修改。
- **@DeepSeek 測試**：帳戶餘額恢復後，補寫 `csv.test.mjs` 與 `CSV-TEST.zh-CN/TW/en`，覆蓋 BOM、CRLF、7 欄表頭、中文逗號雙引號多行、公式各前綴與空白、空陣列、非法輸入整體失敗、入參不變，並實際執行。注意：description 斷言按修訂後 3.6 寫——null/undefined 視為空字串、不拋錯；存在且非字串才拋錯；不要按舊 3.6 字面寫「undefined 必須拋錯」。
- **@you（使用者）**：DeepSeek 帳戶 `Insufficient Balance` 仍是測試閉環的唯一阻塞項，需恢復餘額/配額。規格 3.6 措辭已按 Trae 裁定收斂，無需再裁定。

## 9. 本評審未驗證項目

- 未自行執行任何測試或命令（遵指示）。
- 未獨立復現 Chrome 實測結果，僅引用協調者報告。
- CSV 專屬自動化測試的通過數、覆蓋率與失敗路徑均未驗證（檔案缺位）。
- 鍵盤操作、螢幕閱讀器、跨瀏覽器（Edge/Firefox/Safari）未覆蓋。
- 560px 彈窗與 390px 之外的更多斷點僅按程式碼推斷，未實測。
