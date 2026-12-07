# 2026-12-03 故障、並行與持續執行驗收

[简体中文](fault-soak-20261203.zh-CN.md) / [English](fault-soak-20261203.en.md)。補充 [可靠性驗收](reliability-20261203.zh-TW.md)，後續結論優先於舊報告的未驗證列表。

## 範圍與環境

在目前 D:\CustomBot 原始碼開發 Electron 0.1.5 執行。隔離 profile：`.local/reliability-20261203/fault-and-soak/data`；固定專案：`.local/trae-group-acceptance/project`。未修改正式聊天、建立分支、提交、產生安裝套件或更新安裝程式。本輪未修改產品程式碼，以補充真實驗收為主。

使用者選擇 30 分鐘觀察，不操作整機電源。故障前自動化 3 個檔案、140 項通過，見 `.local/reliability-20261203/fault-preflight.log`。

## 已完成真實故障與並行

1. **Trae 本身崩潰**：啟動前確認沒有既有 Trae 程序；原生群聊派送任務後，確認僅本輪專案視窗，再強制結束其程序樹。任務 `7898a739-557f-468d-b8a8-f31e75100477` 保留待確認狀態，檢查確認桌面退出（desktop-exited），經原生復原介面明確確認解除。結果檔案未生成，因此不宣稱原任務成功，也沒有重新派送。
2. **執行中服務異常終止**：任務 `25e8a64c-e1cb-409d-91a1-7d3cfc7f9ec8` 派送後，強制終止測試適配器及隔離服務，保留 Trae。重啟同一 profile 後仍是原任務及 revision，沒有自動產生新任務。原生執行隨後獨占建立結果檔案；匹配唯一結果（matched-result），核對後於原生介面復原。
3. **同專案多廠商競爭**：原生桌面向 Trae 與 Codex 群聊提交同目錄寫入。Codex 顯示真實等待其他成員完成專案檔案操作。`concurrency-1796288258741.jsonl` 恰有四筆：Trae start/end、Codex start/end，後者開始晚於前者結束。請求並行、同目錄執行序列化；這驗證目前組合的目錄租約，非任意廠商或外部程序的檔案鎖。

證據：`.local/reliability-20261203/fault-and-soak/fault-report.json`、`soak-report.json`。四個資料庫 `messages.db`、`runtime.db`、`bursts.db`、`custombot-knowledge.db` 唯讀 `PRAGMA quick_check` 均為 ok，見 `database-check.json`。

## 持續觀察

北京時間 16:58:54 開始，目標 30 分鐘。約每 10 秒檢查服務、群狀態及檔案內容，每約 5 分鐘交替發起 Codex / Trae 真實唯讀任務。模型呼叫期間同一腳本等待回傳，健康採樣並非嚴格固定頻率。最終結果以 `soak-report.json` 的 finishedAt、elapsedMs、samples、heartbeats 為準；沒有 finishedAt 時僅表示執行中，不能宣稱通過。

**最終通過**：17:28:57 結束，實際 1,802,986 毫秒（約 30 分 3 秒）。171 次健康採樣、5 次真實模型檢查成功（Codex 3 次、Trae 2 次），皆核對 turnTerminal=true、turnSucceeded=true。服務健康及群狀態讀取合計中位數 8 ms、P95 12 ms、最大 14 ms；這是本機 HTTP 採樣耗時，不是模型回應延遲。公共檔案不變，無遺留 active.json。

第 10、20 分鐘 Trae 皆為 PID 23584、target `031B25366DCF3F4D7F1CDB4277D7363B`，專案視窗數量為 1。保留起始、中途及結束前資源快照，不以短期採樣宣稱無長期洩漏。結束後四個資料庫再次檢查均為 ok。最終摘要 `final-summary.json`、視窗證據 `native-heartbeat2.json` / `native-heartbeat4.json`、清理回執 `cleanup.json`。測試服務、所屬子程序及 Electron 已結束；Trae 專用視窗確認無活動任務及草稿後關閉。

## 邊界

程序異常終止不等於整機斷電，未驗證磁碟快取遺失、檔案系統損毀、UPS 或硬體斷電。30 分鐘不能證明多日穩定。僅本機 Windows、目前 Trae 與 Codex 組合，不推廣到全部廠商或平台。使用真實本機登入與額度。復原不回滾外部副作用；關閉測試視窗前檢查沒有活動任務或使用者草稿。
