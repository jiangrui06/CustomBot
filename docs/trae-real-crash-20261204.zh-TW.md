# 真實 Trae 程序崩潰復原驗收

2026-12-04，北京時間約 13:52–13:56。CustomBot 開發版 0.1.6、Windows Trae CN 3.4.28、Node 24.20.0。未封裝、未更新已安裝版、未修改產品原始碼。

從原生 CustomBot Electron 群聊派發給真實 Trae，沒有人工貼入任務或搬運回覆。使用新隔離 profile 與 `D:\CustomBot\.local\trae-group-acceptance\project`，只建立唯一前綴測試檔案。開始前確認沒有 Trae 程序及未確認鎖。

真實 Node 命令先獨占建立 started 檔案，等待 120 秒再建立 done。確認子程序與唯一專用視窗後，強制終止 Trae PID **25248** 的程序樹。這是真實軟體異常終止故障注入，不是模擬鎖，也不是捕捉到 Trae 自發崩潰或系統斷電。

原任務 `3c1da295-c032-4c5d-8769-7dd50bf81eaa` 保留 uncertain，群聊記錄失敗而非成功；子程序停止，done 未生成。恢復接口確認 `desktop-exited`。重啟隔離 CustomBot 後仍找到原任務，透過原生設定勾選確認、解除占用並保存回執，未手動修改鎖。

復原後兩輪原生群聊任務自動回傳並產生正確 JSON：任務 ID `8c6747ef-6328-410a-8baa-9bdee40cf7e6`、`39cf39b6-6757-4590-a1a4-d15b90926fa3` 不同；同用新 PID **19992**、視窗 target **E27CBCE423B90D1EA33AFCAE188DAE60**。核對實際檔案、標記及回覆，沒有誤認上一輪結果；原命令未重派、done 最終仍不存在、專案租約清空。

前置自動化 **16 項通過**；復原後獨立執行專案測試 **21 pass / 0 fail**，不宣稱由 Trae 執行。證據在 `.local/trae-real-crash-20261204/`：`report.json`、含檔案雜湊的 `artifact-verification.json`、`project-tests.log` 與三張原生截圖。

初次腳本錯把固定錯誤文案當判定條件，實際回傳 `Target page, context or browser has been closed`，因此等待逾時。保留 `first-attempt.json` 與初次日誌；修正判定後承接同一任務復原，未重跑中斷命令。技術錯誤文字仍可改善，腳本逾時不計為產品復原失敗。

最終 completed、appsAndServersClosed、ownedTraeClosed 均為 true。測試 Trae、Electron 及服務已關閉；無 Trae 殘留、9067/9068 無監聽、無 active.json，保留證據與隔離產物。結論限本機本版本的程序樹異常終止、重啟後復原及兩輪呼叫，不代表所有崩潰、斷電、多廠商並行或長期穩定均通過。

後續：已於傳送等待修復後補測執行中 Trae 異常退出及重啟後兩輪耗時，見 [異常退出補測](trae-live-crash-restart-20261204.zh-TW.md)。
