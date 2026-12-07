# Trae 重啟、取消復原後的會話隔離驗收

2026-12-04，Windows CustomBot 原始碼/開發建置 0.1.6、Trae CN 3.4.28、Node 24.20.0。未打包、提交或更新已安裝版，保留既有變更。

## 實機發現與修復

首輪重啟隔離成功後，同會話接續被安全拒絕。Trae 完全恢復後，側欄任務項、聊天容器、訊息列表都帶相同 `data-session-id`。原先查詢全部節點，誤判目標不唯一。

`server/trae-desktop-conversation.ts` 將導航及既有任務列舉限制到側欄任務項，不點擊正文、不放寬唯一性檢查。`server/trae-desktop-conversation.test.ts` 加入三種節點同 ID 的回歸測試。修復後自動化 **4 檔案 19 項通過**；`tsc -p tsconfig.server.json` 通過，再完整重跑實機驗收。

## 真實流程與結果

新隔離 profile，授權專案 `.local/trae-group-acceptance/project/PARALLEL-1796302816219/trae`，前綴 `RST-1796366158410`。全部請求從原生 CustomBot Electron 群聊送出、自動回群；未手動向 Trae 貼上任務或搬運結果。腳本啟動即追加執行紀錄，再獨占建立 started/done 檔案，以發現重播。未複製供應商憑據。

1. **雙端重啟通過。** A 執行一次命令並取得會話口令。關閉隔離 CustomBot，在任務完成、無占用時結束本輪 Trae，再重新啟動。Trae PID **27408→24932**。B 使用新原生會話，回覆 UNKNOWN，正文沒有 A 口令，舊命令未重播。
2. **重啟後 A 正常追問通過。** A 在新原生會話中取得自己由 CustomBot 提供的歷史，找回口令；無 B 任務標記，未再次執行舊命令。
3. **取消、重啟 CustomBot、確認原任務通過。** 真實 Node 命令 PID **43668** 等待外部屏障時，在原生群聊停止本輪。重啟 CustomBot 後，Trae 及原命令仍存活，任務 `eff46687-a201-4bb3-a4d8-74674c9c507c` 保持 uncertain；檢查為 `unconfirmed`、不可解除。釋放屏障後原命令完成，轉為 `matched-result`，透過原生設定檢查、勾選並確認解除，未手動刪鎖。
4. **取消復原後 B 隔離及防重播通過。** B 綁定新原生會話，仍回覆 UNKNOWN；正文沒有 A 初始口令及取消輪次新增口令。四條命令各僅一條啟動紀錄，完成檔案 PID/時間相符；取消輪次未被標為成功。

原生會話 ID：A 重啟前 `6b125f6f8764ce17e66c9e61`；B 重啟後 `6b125f9bdf2bc385d3ad6c2b`；A 恢復追問 `6b125faadf2bc385d3ad6c34`；B 取消復原後 `6b12603edf2bc385d3ad6c43`。四者不同，符合重啟後重新綁定設計。

## 證據、清理與限制

`.local/trae-context-restart-20261204/` 保存 `report.json`、`verification.json`、`native-after-recovery.png`、`server.log` 及首次拒絕紀錄。自動化紀錄：`.local/trae-context-restart-preflight.log`、`trae-context-restart-typecheck.log`。重現腳本 `.local/trae-context-restart-20261204.mjs`；獨立核對 `.local/verify-trae-context-restart-20261204.mjs` 驗證 ID、口令、取消狀態、執行次數及 SHA-256。

首輪僅兩條命令執行，取消命令未啟動；腳本只等待 started 檔案，最終逾時。保留紀錄，後續改為失敗事件立即結束等待。額外觸發的隔離故障通知視窗已清理；復跑僅在隔離環境設 `OMB_CHIEF_INCIDENT_TURNS_PER_HOUR=0`，避免額外通知任務干擾，不改正式設定。

復原後最後一輪於傳送前就緒階段等待約兩分鐘才成功，原因未定位，不聲稱即時復原。診斷工具最後一次檢查遇到正常驗收清理關閉視窗，不計為 Trae 崩潰。測試 Electron、服務、Trae 已關閉；9087/9088 無監聽，無 active.json；保留有用證據。

結論限於本機本版本、正常雙端重啟、取消等待後重啟 CustomBot，以及四條可觀測命令未重播。不代表任意副作用嚴格 exactly-once、斷電、所有崩潰原因或所有供應商版本相容。共用專案檔案及供應商全域記憶不是安全隔離沙箱。

後續：傳送就緒檢查已修復並完成真實最小化視窗驗收；歷史事件仍不能唯一歸因。見 [傳送等待定位與驗收](trae-send-wait-20261204.zh-TW.md)。
