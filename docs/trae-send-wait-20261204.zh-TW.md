# Trae 復原後傳送等待定位與驗收（2026-12-04）

## 結論

原始碼/開發預覽 0.1.6，Windows，真實 Trae CN 3.4.28。已修復傳送就緒檢查反覆短逾時；未打包、未更新安裝版。歷史約兩分鐘等待缺少逐次紀錄，不能唯一歸因。舊演算法完整重跑未重現長等待（復原後 4.153 秒傳送、14.830 秒完成）。但最小化實驗中，六次 1 秒檢查有四次連續因可見、啟用、穩定性等待逾時；新檢查三次皆成功，2.025、2.026、2.044 秒。最小化時 document.visibilityState 仍為 visible。

## 修改與驗證

`server/trae-desktop-send.ts` 將單次檢查改為最多 5 秒，總等待 30 秒，取代最多五分鐘的 1 秒重試；關閉或入口不唯一立即失敗，其餘原因分類並提供修復提示。30 秒僅限制傳送就緒，不限制整體啟動或模型執行。`trae-desktop-launch.ts` 傳送前再查取消與草稿所有權，不強制點擊、不代批、不自動重送；可選 `CUSTOMBOT_TRAE_TRACE_DIR` 記錄時間與原因，不記提示詞。

最終實機驗收前，自動化 5 檔案 25 項通過、服務端 TypeScript 通過；紀錄位於 `.local/trae-send-wait-tests.log`、`.local/trae-send-wait-typecheck.log`。

固定授權目錄內 `PARALLEL-1796302816219/codex` 專案與隔離 profile，由原生 CustomBot Electron 群聊傳送，真實 Trae 執行並自動回群，無手動搬運。原生設定檢查取消任務為 matched-result 並確認解除占用，再最小化 Trae 發送 B：就緒 **1.380 秒**、開始至傳送 **8.347 秒**、完成 **24.749 秒**、零次重試。B 回覆 UNKNOWN，正文無 A 的兩枚口令；四條命令各執行一次，完成檔案與紀錄一致。獨立核對與 SHA-256 已保存。測試 Electron、服務、所屬 Trae 視窗已關閉，9087/9088 無監聽、無 active.json。

## 中間紀錄與限制

重啟後第一條 B 僅回覆任務標記、遺漏 UNKNOWN；正文無 A 口令，但該次回答斷言不算通過，未重送命令。取消測試的釋放檔案因前次清理已存在，命令重啟前已完成；本輪僅證明取消且完成任務重啟後復原，命令仍等待時重啟沿用先前基線證據。視窗定位及不支援的 CDP 介面失敗均在傳送前；最終核對 PID、專案標題與 Win32 最小化狀態完成測試。

探測草稿被追加文字後安全拒絕，未覆寫；原文保存在 `preserved-edited-test-draft.txt`。工作區信任僅批准隔離目錄；故障通知遺留任務經真實 desktop-exited 檢查復原，未刪鎖。隔離環境最後顯式暫停主助手通知，不能僅依賴通知限額 0。

證據：`.local/trae-send-wait-baseline-20261204/`、`.local/trae-send-wait-fixed-20261204/`（報告、階段紀錄、失敗紀錄、截圖、verification.json）。探測 `.local/trae-actionability-repeated.mjs`；最終續接 `.local/trae-send-wait-last-20261204.mjs`；核對 `.local/verify-trae-send-wait.mjs`。續接腳本綁定本次紀錄，不可視為可重複傳送的新測試。

本次未再出現兩分鐘等待；不保證所有版本、彈窗、負載下即時復原，也不將同類機制當作歷史事件唯一原因。

後續：已以全新釋放檔案與同 PID 連續心跳補齊執行中取消、重啟與復原；見 [真實補測](trae-live-cancel-restart-20261204.zh-TW.md)。
