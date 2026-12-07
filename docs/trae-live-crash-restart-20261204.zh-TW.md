# 執行中 Trae 異常退出、重啟與傳送等待補測

2026-12-04。CustomBot 原始碼/開發預覽 0.1.6，HEAD `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`，保留既有修改。Windows、真實 Trae CN。本輪新增隔離驗收腳本與文件，未修改產品程式碼、未打包或更新安裝版。

先跑相關自動化，5 檔案 25 項通過（`.local/trae-live-crash-preflight.log`），再由原生 CustomBot Electron 群聊派發到真實 Trae，不以瀏覽器替代、不手動搬運任務或結果。

開始前無 Trae 進程及 active.json。新隔離 profile、唯一證據目錄、授權專案 `PARALLEL-1796302816219/codex`。原命令每 200 毫秒寫心跳並等待唯一釋放檔案；追加啟動紀錄、獨占建立 started。確認心跳增長、PID 存活、done/釋放檔案不存在，且僅有一個所屬專案視窗後，強制終止本輪 Trae 進程樹。

這是真實軟體異常終止故障注入，不是偽造狀態或捕獲自發崩潰；覆蓋原命令隨進程樹退出，不涵蓋脫離進程樹的命令及所有內部崩潰原因。

## 結果

Trae PID **41152**、原命令 PID **31680**，終止前心跳 **9**。兩者退出，原 done 不存在，原任務 `ee3dd49b-11cc-4e8e-aa41-b41506f344fd` 保持 uncertain，群聊失敗而非成功。重啟隔離 CustomBot 後仍辨識同一任務，檢查 **desktop-exited、recoverable=true**，經原生設定檢查、勾選、確認解除占用。未刪鎖、未重派。新任務自動重啟 Trae，新 PID **39872**。

| 場景 | 就緒等待 | 開始至傳送 | 完成 | 重試 |
| --- | ---: | ---: | ---: | ---: |
| 重新啟動後首輪 | 0.040 秒 | 16.808 秒 | 26.493 秒 | 0 |
| 同視窗最小化後下一輪 | 1.514 秒 | 8.303 秒 | 15.800 秒 | 0 |

兩輪自動回群、相同新 PID 與視窗 target ID、回覆標記各自匹配。總共三條不重複啟動紀錄：中斷命令一次、新命令各一次。新 started/done PID、時間一致；原 done 最終仍不存在、原 PID 已停止。不將中斷命令判成功或重試。

## 證據與限制

執行標識 `CRASH-1796368386741`，證據 `.local/trae-live-crash-20261204-gRiByJ/` 含 report.json、verification.json、server.log、trace、心跳、截圖及 SHA-256，獨立核對通過。`.local/trae-live-crash-20261204.mjs` 可重現，`.local/verify-trae-live-crash.mjs` 接收證據目錄。taskkill 中文輸出有編碼亂碼，退出依據是實際 PID 與檔案，不依賴該文字。

測試 Electron、服務、Trae 已關閉，9087/9088 無監聽、無 active.json；保留證據與腳本，刪除一次性產生器。未改正式聊天或專案資料。

本機本版本本次故障注入及復原後兩輪未長時間卡住，不代表任意副作用嚴格 exactly-once、脫離進程樹命令、斷電、所有崩潰原因或版本相容。先確認桌面退出並解除占用，再由新任務重啟 Trae；不保證任何重啟順序皆可無條件解除。
