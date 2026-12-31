# CustomBot 第五階段 · Windows 版本對照與驗收

2026-12-27 · 基準 `75182d8` 加本機修改 · [简体中文](custombot-phase-5-2026-12-27.zh-CN.md) · [English](custombot-phase-5-2026-12-27.en.md)

## 哪些功能已交付

| 版本 | 狀態 | 可核對的內容 |
| --- | --- | --- |
| [0.1.5 Windows x64](https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5) | 公開下載 | 發行說明列出應用程式內更新。本輪從安裝程式擷取隨附服務，驗證建立助理、對話、知識綁定、連線和加密備份。發行標籤 `09ab614` 只有文件與授權，無法證明實際建置提交。 |
| [歷史 0.1.6](../release-0.1.6.zh-TW.md) | 本機建置紀錄 | 記錄了自管 Node、連線診斷、復原及占用管理。缺少建置提交與完整原始碼對應關係，未作為本輪交付憑據。 |
| 目前 0.1.6 原始碼 | 未發行 | 包含目前工作區修復與本頁檢查。未產生安裝程式或 ZIP，未執行安裝精靈、安裝程式覆蓋升級或遠端發行。 |

核驗時，公開安裝程式 `CustomBot-0.1.5-setup.exe` 為 277,116,998 位元組，SHA-256 為 `1987f7170705ec79aa182009e176d251a0a9a4a56cf4387ba5eb463b97e5c72d`。三份公開檔案的摘要保存在 [版本紀錄](../../scripts/windows-releases.json)。

## 15 · 合併前檢查

[Windows 工作流程](../../.github/workflows/custombot-quality.yml) 在提取請求、合併佇列、推送到 main 及手動觸發時執行。原快速推送檢查不變。Windows 上安裝鎖定相依套件後使用 Node 24 執行以下命令。

```text
node scripts/custombot-quality.mjs
node --test scripts/windows-release.node-test.mjs
```

服務測試依序執行，逐檔核對必須通過的案例。關鍵案例缺失、略過、異常退出或報告損壞均會失敗。GitHub 工作摘要顯示失敗步驟，上傳測試 JSON 和摘要，保留 14 天。合併版實測 **11 個測試檔案的 92 項通過，另有 44 項未被定向篩選選中。發行驗證 6 項通過**。在隔離副本刻意關閉接管、放寬複核、漏清封存、允許過期回應覆蓋清單，四類退化全被斷言識別。首次接管冷啟動逾時排除在外，單獨重跑命中狀態斷言。還原程式碼後重新執行。本輪僅在本機 Windows 執行，未推送工作流程或修改遠端保護規則。若要強制阻擋合併，儲存庫規則需將 `CustomBot Windows regressions` 設為必要狀態檢查。

群聊停止案例在聯合執行中首次達到 45 秒總時限。改用儲存庫的 Windows 主機時限，保留所有步驟的原判定期限及 11 秒延遲訊息觀察。

## 16 · 發行與升級

- 以後明確打包時，`pnpm package:win` 使用全新輸出目錄，建置前後核對提交、Git 樹、工作區修改摘要、鎖定檔和工具版本。乾淨候選進入 `release/windows-<版本>`，拒絕覆寫既有候選。未提交建置進入獨立的 `release/local-…`，無法通過候選驗證。紀錄包含 `release-receipt.json` 和 `SHA256SUMS.txt`。本機紀錄提供可追溯資訊，未提供簽章認證。
- 在 Windows 上執行 `node scripts/windows-release.mjs verify <目錄> [版本]`，預設檢查目前原始碼版本。核對安裝程式產品版本、檔名、大小、SHA-512、`latest.yml` 和差分檔。新候選必須與建置原始碼和紀錄相符。公開版本依登記的三個 SHA-256 核對。正式發行後將三個摘要登記至版本紀錄，保留原始建置憑據，不重用已登記版本。歷史 0.1.5 驗證通過，指定 0.1.6 時拒絕。
- 升級複驗使用 `node scripts/verify-custombot-upgrade.mjs --old-server <已核驗的0.1.5資源目錄下的server> --desktop-web <目前預覽目錄> --screenshots <新截圖目錄>`。移除後兩個選項只做服務驗收。舊服務入口會先核對摘要。指令碼只在私有臨時目錄產生和復原資料。預覽目錄提供 Vite 產生的測試頁面。
- 以 0.1.5 正式服務產生測試資料，啟動目前原始碼後核對助理、對話、知識、綁定和連線。兩版加密備份分別復原至空白實例，密碼錯誤時未寫入，正確密碼復原後重新啟動。原地升級保留原連線，可攜式備份不匯出連線憑證，復原後使用目標實例的測試帳號。三次 Electron 43.7.9 桌面驗收均可繼續對話和檢視原文，連同初始對話共 4 次測試問答。備份相關回歸 126 項通過，5 項受 Windows 檔名、大小寫或資料庫日誌條件限制略過。
- 使用真實應用程式、HTTP、SQLite 及隔離測試 CLI 和本機模型介面，無真實供應商帳號或計費。只驗證資料升級與復原，未驗證 Windows 安裝範圍、登錄和更新程式替換。

## 20 · 專案目錄占用

[專案回合模組](../../server/host/project-turns.ts) 統一申請、提交、完成、失敗、釋放和重啟核對。確認未啟動的任務可以釋放，是否接管還需核對停止狀態和資源條件。提交後證據不足則繼續保護。瀏覽器工具申請資源時保留原回合物件，避免完成事件落到副本上。SQLite 對照實驗中舊實作殘留一項未確認占用，新實作殘留為零且能重新申請。7 個服務案例在修改前後均通過，涵蓋未啟動、執行中、完成、取消、重啟與未知狀態。另有 60 項去重單元測試通過，與合併前檢查有重疊。

## 設計依據

2026-12-27 核對了上游 CI、發行指令碼與儲存庫 host 規範。沿用維護中的 [GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)、[Vitest 報告](https://vitest.dev/guide/reporters)、electron-builder、[Playwright Electron](https://playwright.dev/docs/api/class-electron)、[Node 事件](https://nodejs.org/api/events.html) 和 [SQLite 交易](https://www.sqlite.org/lang_transaction.html)。沿用既有元件可以保留協定和快速檢查，無需引入上游全平台發行、第二套目錄鎖或備份格式。工作流程操作固定到具體提交，採用 MIT 授權。未新增執行相依套件或複製外部實作。參照 [SLSA 建置紀錄](https://slsa.dev/spec/v1.2/build-provenance) 和 [GitHub 不可變發行](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases) 區分本機建置與發行依據，未啟用遠端證明。後續維護需同步關鍵案例名稱、操作版本和公開檔案摘要。
