# 2026-12-03 Trae 當機恢復與多廠商並行補充驗收

[简体中文](crash-concurrency-20261203.zh-CN.md) / [English](crash-concurrency-20261203.en.md)

在現有 D:\CustomBot 測試原始碼/開發桌面 0.1.5，基線 74bcbf9976815d24aa678d556ab9cbcbf30c8dfa。未修改產品程式碼、建立分支、提交、打包或更新已安裝版。測試 profile 與共享租約資料庫隔離；只在獲准的 `.local/trae-group-acceptance/project` 建立本輪識別檔案/子目錄。

## 自動化

`automated.log`：7 個檔案、21 項通過，涵蓋 Trae 狀態/恢復、持久化專案租約、父子目錄保護及恢復元件。先自動化，再注入真實故障。

## Trae 原生程序異常結束

事前確認沒有執行中的 Trae。原生 CustomBot 群聊派發真實命令：獨占建立 started 檔案、等待 120 秒、再建立完成檔案。確認 started 與實際子程序後，核對 Trae 唯一視窗屬於測試專案，再強制終止程序樹。這是異常結束注入，並非發現或重現 Trae 自然當機漏洞。

- Trae PID 23812 與原命令子程序退出；保留 started 副作用，未產生完成檔案。
- CustomBot 顯示實際失敗活動訊息，原 task 保持 uncertain；檢查為 desktop-exited，未自動刪鎖或重送。
- 另一原生 CustomBot 派發 Codex 同目錄任務，確實等待 Trae 原任務。經原生介面明確確認恢復並保存憑證後，Codex 才繼續產生正確檔案、自動回覆。
- 恢復後原生群聊連續兩輪呼叫 Trae，PID 皆為 13224、視窗 Target ID 相同，task ID 不同。兩個獨占檔案各自符合當輪，結果自動回群。原中斷命令未重放，原完成檔案始終不存在。
- 首次驗收腳本只等待失敗終態文字，但產品實際記錄失敗活動訊息，因此腳本逾時。修正斷言後重開同一隔離 profile，檢查、恢復原任務，未重新注入或重送原任務。此腳本問題不計為產品 Bug；初次報告保留為 `crash/first-attempt.json`。

證據：`.local/crash-concurrency-20261203/crash/report.json`；腳本 `.local/crash-real-trae.mjs`、本次續接 `.local/crash-resume-trae.mjs`。

## 邊界

未驗收整機斷電、作業系統當機、網路斷線、不同企業策略、多日執行或所有廠商組合。終止原生程序不保證所有環境都無外部子程序殘留，因此本輪獨立檢查實際命令 PID；恢復仍須核對原執行與檔案副作用，不能盲目重試。

## 三廠商真實並行與重複執行

Trae、Codex、WorkBuddy 分別在三個原生 CustomBot 執行個體的群聊執行獨立專案任務，共用隔離租約資料庫。屏障腳本先獨占建立 started 檔案並等待；驗收確認三個實際子程序存活、三筆專案租約存在、尚無完成檔案，再統一放行。模型各自執行 Node 測試、保存日誌。

- 第一輪：三廠商實際命令同時存活，產物符合當輪識別，真實 Node 測試各 1 項通過、0 項失敗，終態自動回群。新 Trae 工作區首次顯示信任提示，只確認自建測試工作區；未貼上任務、搬運回覆或更改原生執行審批策略。
- 第二輪：重用三個隔離 profile、群聊及專案，改用新識別、新腳本及新檔案。11 次程序檢查跨越 **10,086 ms**，三個命令持續共同存活，期間無完成檔案；統一放行後，三方新產物符合新識別，真實測試各 1 項通過、0 項失敗，自動回群，未把上一輪結果當成本輪完成。
- 兩輪共 6 次實際專案測試執行通過。正常結束後共享租約為空。證據 `parallel/report.json`、`parallel-warm/report.json`；腳本 `.local/parallel-real-vendors.mjs`、`.local/parallel-warm-vendors.mjs`。

這證明本機指定三個提供方的獨立專案並行與重複執行，不代表所有廠商、模型或持續高負載已驗收。同目錄競爭與當機後等待使用前述獨立測試，不能用獨立目錄並行代替同檔案互斥證明。

## 清理與交付

證據根目錄 `.local/crash-concurrency-20261203`。測試 CustomBot 與服務已關閉，登記的服務後代程序無殘留（`remaining-owned-processes.json` 為 `[]`）。確認無 active.json、執行中任務及草稿後，關閉兩個 Trae 測試專案視窗，見 `cleanup.json`。保留報告、測試 profile、腳本及實際產物供複查，刪除臨時介面探針。三語文件同步，未打包。
