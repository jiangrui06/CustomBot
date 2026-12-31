# CustomBot 第四階段修復與驗收

2026-12-27 · Windows · 基準 `75182d8` 及本機尚未提交的修改。範圍為 12 月 26 日全域審查的 09、10、11、18、19。

## 逐項結果

| 編號 | 原因與處理 | Chrome 和 Electron 的隔離驗收 |
| --- | --- | --- |
| 09 | 連線流程把驗證、儲存、建立混成一次操作。現在分開回報，僅在同一程序、相同設定且最近驗證仍有效時，允許在驗證後 120 秒內單獨重試建立。逾時或憑證變更時提示重新驗證和額度影響。 | 預設助理 ID 衝突，建立回傳 409。移除測試衝突後重試回傳 201。合計驗證 1 次、新增 1 個助理。更換模型後觸發新驗證。 |
| 10 | 同名預設覆寫且中途發生錯誤會漏掉重新整理。現在逐檔讀取並記錄，允許略過、重新命名和確認覆寫。交易內核對文件 ID 與內容版本。 | 混選 8 份，新增 2、重新命名 1、覆寫 1、略過 1。無效 UTF-8、超出 512 KiB、確認後另有修改的 3 份遭拒。清單與資料庫一致，只有 1 筆覆寫紀錄，另一知識庫未變。 |
| 11 | 聊天把知識引用視為本機檔案。現在先辨識文件路徑，依文件 ID 唯讀開啟來源。用偏移量和文字摘要核對引用位置。 | 使用實際檢索產生的引用建立對話。聊天、側邊欄和閱讀器的方括號標題一致，含表情符號的中文長文定位正確，Esc 還原焦點。舊連結開啟全文，引用處修改後不再醒目標示，文件或知識庫刪除後提示無法使用。Chrome 另驗一般檔案下載內容。 |
| 18 | 舊確認只檢查權限相容性。現在同時核對原連線、目標帳號、計費方式、對話和預設模型的影響範圍。 | 相同連線切換無需額外確認。跨帳號、跨供應商取消均為零寫入。確認後下一則訊息送達目標測試連線。完整存取維持原值，權限不相容時經確認改為詢問。 |
| 19 | 關閉邏輯和提交狀態不同步。現在儲存期間說明無法取消，統一阻擋退出和重複提交。 | 暫留真實 409、201 回應。關閉、取消、Esc 和重複提交均無效。失敗保留草稿並恢復操作，重試成功僅新增 1 個助理。 |

## 實作依據與相容性

查閱於 2026-12-26 至 27 日。沿用專案維護的 React 元件、現有服務和 SQLite。官方資料僅用於核對行為，未複製第三方程式碼，相依版本與授權不變，無新增背景服務或資料庫遷移。

- 09、19 參考 [Stripe](https://docs.stripe.com/api/idempotent_requests) 的重試語意、[React useRef](https://react.dev/reference/react/useRef) 和 [MDN disabled](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/disabled)。只保留短期驗證狀態，重新啟動後失效。儲存時不提供可能誤導使用者的背景取消按鈕。
- 10 沿用逐檔介面和 [SQLite](https://www.sqlite.org/lang_transaction.html) 交易，依 [TextDecoder.fatal](https://developer.mozilla.org/en-US/docs/Web/API/TextDecoder/fatal) 嚴格解碼。收到 [HTTP 409](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/409) 同名衝突後取 `version`，只有使用者確認時才帶上 `overwrite: true` 和 `expectedVersion` 重送。舊用戶端只傳覆寫旗標將收到 400，版本失效回傳 409。
- 11、18 沿用 [FTS5](https://www.sqlite.org/fts5.html)、現有閱讀元件和確認框，參照 [MDN dialog](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog) 與 [WAI-ARIA](https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/)。無需另建索引或維護第二套權限規則。引用片段可省略，定位資訊不授予存取權。

## 驗收範圍

合併版針對性回歸共 34 個測試檔案，659 項通過，Windows 依既有條件略過 1 項 Unix FIFO 測試。伺服器、前端、手機協定型別檢查及修改檔案 lint 通過。16 個語言目錄檢查通過。臨時預覽編譯器對既有兩個 `::highlight` 選擇器發出警告。

每輪使用獨立專案、臨時使用者目錄、設定、連接埠、SQLite 檔案和瀏覽器設定檔。使用真實 Chrome 和 Windows Electron、CustomBot 服務、本機相容 HTTP 測試服務與測試 CLI。未使用既有帳號或使用者資料，未驗證外部模型的生成品質、實際扣費或其他平台。未產生發行套件。
