# CustomBot 第七階段修正與驗收

2026-12-28 · [简体中文](custombot-phase-7-2026-12-28.zh-CN.md) · [English](custombot-phase-7-2026-12-28.en.md)

## 操作與資料邊界

| 範圍 | 規則與驗收 |
| --- | --- |
| 18 模型 | 讀取與選擇都要核對連線版本。更換連線後捨棄過期清單，寫入前再變更則傳回 409。手動輸入清單外模型仍可用。 |
| 04 知識編輯 | 文件 ID 隔離重新命名與編輯。舊儲存回應只確認已提交的版本。本機擁有者的編輯草稿獨立儲存在知識資料庫中，不進入正式檢索或圖譜。備份資料庫時也會包含草稿。 |
| 17 專案首個任務 | 獨立記錄對話、原傳送 ID 和提交內容。重新整理後可手動重試，確認後清除。重試不取代新草稿。瀏覽器拒絕儲存時只能保留頁面內狀態。 |
| 04、10、19 建立與匯入 | 同一表單沿用提交識別碼。另開表單可主動建立同名項目。助手回執與助手共同儲存。知識寫入和回執在同一交易提交。匯入斷線後核對回執，無法確認時允許再次查詢。 |
| 11、13 檢索和圖譜 | 以命中片段對應的原文核驗位置。僅顯示前 150 個節點時仍用全庫名稱排除歧義，無需讀取隱藏文件正文。 |
| 14 驗收 | 在截斷前統計失敗次數。每類最多 20 筆，工具失敗優先，仍可查看原始記錄。 |
| 15 檢查 | 按檔案與完整案例名稱核對唯一通過記錄。工具已執行後遇到協定錯誤應回報動作未完成。過長請求只有在確實縮小時才重送。 |

## 設計依據與維護

沿用既有連線版本、傳送識別碼、SQLite、FTS5 和 Vitest 報告。依名稱去重會忽略刻意重複的操作，獨立訊息佇列會重複既有投遞責任。只參考以下官方文件的設計，沒有引入第三方程式碼或相依套件。關鍵案例改名時一併更新檢查清單。

## 驗收範圍

Windows 隔離服務與暫存資料庫。Chrome 和 Electron 驗證舊回應、連線中斷、重新整理、重試、引用和驗收卡。使用本機回環模型服務及測試 CLI。未使用正式帳號，未安裝、打包、發佈或變更遠端儲存庫設定。

2026-12-28 · [React](https://react.dev/learn/preserving-and-resetting-state) · [Web Storage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) · [If-Match](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/If-Match) · [Stripe](https://docs.stripe.com/api/idempotent_requests) · [SQLite](https://www.sqlite.org/lang_transaction.html) · [FTS5](https://www.sqlite.org/fts5.html#the_snippet_function) · [Vitest](https://vitest.dev/guide/reporters.html)
