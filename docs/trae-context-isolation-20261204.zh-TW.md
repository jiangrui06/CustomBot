# Trae 原生會話隔離修復與真實驗收

後續重啟、取消復原驗收及側欄節點定位補修見 [重啟與取消復原驗收](trae-context-restart-20261204.zh-TW.md)。

2026-12-04；CustomBot 原始碼/開發建置 0.1.6，Windows Trae CN 3.4.28，Node 24.20.0。基線提交 `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`，保留既有未提交變更；未建立分支、提交、打包或更新已安裝版。

## 根因與修復

舊適配器按專案重用視窗，但 ACP `session/new` 只保存專案目錄，未建立或綁定 Trae 原生會話。實機 DOM 證實不同 CustomBot 群聊的任務堆在同一 Trae 會話 `6b116863391ee2ea67376d1a` 中。唯一完成標記可以避免拿錯舊回覆，卻無法阻止模型看到舊會話內容。

沿用既有視窗、ACP、租約及復原機制，增加 ACP 會話到原生任務 ID 的綁定：首次請求透過原生「新任務」建立空白會話；後續只切回對應任務。傳送前核對目標，傳送後綁定新 ID，等待結果時持續檢查身分。未知入口、找不到目標、輸入不唯一、草稿或已有執行均拒絕派發。傳送後異常仍保留不確定任務占用，不盲目刪鎖或重播。

隔離單位是 **CustomBot/ACP 會話**。同一群聊目前會話的正常追問保留上下文；獨立群聊不因使用同一專案視窗而混入歷史。重啟後新 ACP 會話建立新原生任務，不猜測舊任務歸屬。原生列表無法定位目標時安全拒絕，尚未實作虛擬列表中任意歷史任務的自動搜尋。

修改 `server/trae-desktop-launch.ts`、`server/trae-desktop-conversation.ts`；新增 `server/trae-desktop-conversation.test.ts`。這是既有適配器的綁定修復，未引入新框架或供應商私有 API。

## 自動化及真實驗收

先執行會話、任務狀態、復原測試：**3 檔案 16 項通過**；`tsc -p tsconfig.server.json` 通過。

使用新的隔離 CustomBot profile，從原生 Electron 群聊連續發起 **A→B→A→B 四輪真實 Trae 請求**，專案為授權的 `.local/trae-group-acceptance/project/PARALLEL-1796302816219/trae`。A 提供隨機測試口令，禁止存入檔案或記憶；B 判斷目前上下文是否知道其他會話的口令。未手動向 Trae 貼上任務或搬運結果。

| 輪次 | 原生會話 ID | 結果 |
| --- | --- | --- |
| A1 | `6b125bc7451b38762cf91b0f` | 回傳目前隨機口令 |
| B1 | `6b125bd3451b38762cf91b16` | UNKNOWN；聊天正文不含 A 口令 |
| A2 | 與 A1 相同 | 正確找回 A 口令；正文不含 B 任務標記 |
| B2 | 與 B1 相同 | UNKNOWN；仍不含 A 口令 |

四輪自動回群，CustomBot turnId 不同；Trae PID **17444**、視窗 target **93B3DB00E656CCB030128D848EB4FBD8** 一致。另在真實 Trae 驗證草稿完整保留並拒絕切換、找不到綁定會話時拒絕、取消後不切換；三項通過。

## 證據與邊界

證據目錄 `.local/trae-context-20261204/`：`report.json`、`native-guards.json`、`verification.json`、`native-context-b.png`、`server.log`。自動化與型別檢查紀錄：`.local/trae-context-preflight.log`、`.local/trae-context-typecheck.log`。重現腳本 `.local/trae-context-20261204.mjs`，獨立核對 `.local/verify-trae-context-20261204.mjs`。獨立斷言核對口令、ID、四個完成事件、同視窗與保護行為，保存原始碼及證據 SHA-256。

保留初次問題紀錄：入口樣式由「新任務/插件市場/我的站點」共用，前兩次安全拒絕未傳送，後改為可見狀態加準確文字；第三次誤將側欄標題算成聊天正文，修正範圍後完整重跑。最終四輪通過後 Playwright 截圖逾時，另重開同一隔離 CustomBot 透過 Electron capturePage 補取，未重播模型任務。`capture-timeout-report.json` 保留原始逾時，最終報告保留 captureWarning。

測試視窗、Trae、服務已關閉；9087/9088 無監聽，無 active.json。暫時認證副本已刪除，原認證雜湊未變；保留有用隔離產物。僅清理本輪建立的暫時檢查腳本。

結論限於本機本版本的會話隔離及正常追問。共用專案檔案、供應商全域規則或記憶不構成安全沙箱；未證明所有版本、語言或歷史視窗組合皆相容。已污染的舊 CustomBot 歷史不會自動刪除；修復後建立獨立新對話可避免繼續攜帶舊歷史。
