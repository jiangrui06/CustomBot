# 原命令執行中取消、重啟與復原：真實 Trae 補測

日期：2026-12-04。原始碼/開發預覽 0.1.6，HEAD `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`，保留既有修改。Windows、真實 Trae CN；本輪新增驗收腳本、證據與文件，未修改產品程式碼、未打包或更新安裝版。

## 流程與結果

先跑相關自動化，5 檔案 25 項通過（`.local/trae-live-cancel-preflight.log`），再由原生 CustomBot Electron 群聊呼叫真實 Trae。新隔離 profile、唯一證據目錄，使用授權專案 `PARALLEL-1796302816219/codex`；不操作正式聊天，不手動搬運任務或結果。

1. 阻塞命令每 200 毫秒寫入 PID、遞增序號和時間；唯一釋放檔案起初不存在。啟動紀錄先於副作用追加，started/done 獨占建立，便於偵測重播。
2. 原生群聊停止本輪後重啟 CustomBot，Trae 與原命令持續執行。PID **5192** 不變、心跳 **2 → 43**；釋放與完成檔案皆不存在、執行紀錄一條。再等兩秒確認心跳增長才釋放。取消停止 CustomBot 等待，並非原生執行。
3. 執行中檢查 **unconfirmed、recoverable=false**。釋放後原 PID 完成，匹配原任務 `1d1b5af8-07df-496c-a888-3d514cb6796d`，轉為 **matched-result**；經原生設定檢查、勾選、確認解除占用。未刪鎖、未重派；取消群聊輪次未標成功。
4. 最小化對應 Trae 視窗，再由 B 群聊發送新命令：就緒 **1.260 秒**、開始至傳送 **8.496 秒**、完成自動回群 **17.610 秒**、零次就緒重試。Trae PID、視窗 target ID 相同，新任務使用不同原生會話。
5. 兩條命令各執行一次，PID **5192、23240**，started/done PID 與啟動時間相符。獨立核對通過，保留 SHA-256。

## 證據與限制

`.local/trae-live-cancel-20261204-Sj2vbz/` 含 report.json、verification.json、server.log、trace、心跳、釋放紀錄與 native-after-recovery.png；執行標識 `LIVE-1796367921106`。`.local/trae-live-cancel-20261204.mjs` 每次建立唯一目錄與標識；`.local/verify-trae-live-cancel.mjs` 接收證據目錄。

本輪 Electron、服務及所屬 Trae 視窗已關閉，9087/9088 無監聽、無 active.json；保留證據與可重現腳本，刪除一次性產生器。

補齊上輪釋放檔案遺留而無法證明的執行中重啟條件。本機本版本此次未長時間卡住、兩條命令未重播，不代表任意副作用嚴格 exactly-once、斷電、全部崩潰原因或所有版本相容。本輪重啟 CustomBot，沒有重啟承載原命令的 Trae。
