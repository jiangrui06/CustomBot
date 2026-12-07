# 2026-12-03 可靠性最佳化與驗收

> 後續驗收：Trae 本身程序崩潰、執行中服務異常終止及 Trae/Codex 同專案競爭已有新證據，30 分鐘觀察狀態見 [故障與持續執行記錄](fault-soak-20261203.zh-TW.md)。下文保留各階段當時結果。

本文為目前記錄；舊日期報告保留歷史意義。[简体中文](reliability-20261203.zh-CN.md) / [English](reliability-20261203.en.md)。

## 基線與交付

目前目錄 D:\CustomBot，基線 `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`；上游 D:\OpenMausBot 為 `868a4746d4a6875476501cde7114ab06ad2078d2`。保留原有未提交、未追蹤內容，沒有建立分支、提交、產生發行套件或修改正式聊天資料。

原始碼及開發 Electron 為 **0.1.5**。登錄所指安裝程式 `E:\CustomBot\CustomBot.exe` 為 **0.1.2.0**；`release/win-unpacked` 舊程式為 **0.1.0.0**，不能代表目前安裝。應用程式資訊新增執行來源、頁面版本與建置時間；未更新安裝版。

## 已實作

- 連線區分已發現、提供方回報登入、模型短回覆成功、工具與開發驗證。通用 ACP 設定存在不能證明登入。既有 Bot 也重新驗證；失敗不刪除或重複建立，提示前往提供方設定修復。
- Trae 沿用視窗重用、全域序列化及唯一任務標記，新增唯讀檢查與明確確認復原入口。活動適配器、忙碌視窗、舊結果、過期確認不能釋放鎖。只有唯一匹配結果或原桌面程序確定退出才能確認釋放；先寫回執，再釋放，不重新派送。停止等待不等於停止原生執行。
- 實測修正：通用背景短回覆檢查會占用 Trae 原生全域鎖。此適配器停用背景文字能力，連線僅設定，由明確專案任務進行真實驗證；一般 ACP 不變。
- 群聊沿用協調器、負責人與等待狀態、持久化復原及重複回傳保護；專案租約涵蓋父子目錄重疊，取消及舊代釋放不會破壞新租約。完成卡說明協調者報告不等於獨立檔案／測試驗收；未另建排程系統或偽造產物證據。
- 知識與記憶沿用整頁閱讀編輯、可收起二維圖譜和資源回收筒，統一歷史入口、來源、所屬助手及影響說明。資料庫停用影響文件有效狀態。知識保留最近 20 次內容修改並可撤回；記憶撤回增加雜湊檢查，避免覆蓋後續修改。閱讀檔案不會傳送助手訊息。

## 設計依據

2026-12-03 查閱：[ACP prompt turn](https://agentclientprotocol.com/protocol/v1/prompt-turn)、[Playwright CDP](https://playwright.dev/docs/api/class-browsertype#browser-type-connect-over-cdp)、[SQLite transactions](https://www.sqlite.org/lang_transaction.html)。重用 ACP、TurnResources、KnowledgeStore、memory-journal，以 SQLite SAVEPOINT 保持內容和歷史原子更新。沿用 playwright-core 1.65.1（Apache-2.0），未增加相依套件或複製第三方適配器。CDP 依賴 Chromium 與 Trae UI，維持實驗性邊界；未疊加另一套排程、訊息匯流排或記憶系統。短同步鎖保護跨程序狀態變更，內容及版本檢查拒絕過期復原。

## 驗收

使用 Node **24.20.0**。預設 Node 22 不符合 >=24，其 SQLite 匯入失敗屬環境前提問題。前後端 TypeScript、Vite 建置及修改來源範圍 oxlint 通過。階段測試涵蓋連線、復原、協調器、租約、知識和記憶；群聊階段 206 項、知識階段 51 項、Electron preload 3 項通過。最終集中回歸 24 個檔案、329 項全部通過，見 `.local/reliability-20261203/final-tests.log`，不能將重疊階段數量相加。不是全儲存庫或跨平台驗收。

| 原生 Electron 流程 | `.local/reliability-20261203/` 證據 |
| --- | --- |
| Codex 連線、真實模型複驗、重用 Bot | `connection/report.json`，通過 |
| 群聊兩輪真實 Trae | `trae-final/report.json`，通過 |
| 知識編輯儲存與撤回、圖譜收起、記憶撤回、復原入口唯讀 idle 檢查 | `final-ui/report.json` 及截圖，通過 |

Trae 兩輪從 CustomBot 原生群聊派送，未人工貼入 Trae 或搬運結果。授權專案 `.local/trae-group-acceptance/project`，每輪執行 `node --test domain.test.mjs cli.test.mjs`，實際日誌各 **21 pass / 0 fail**。檔案為 `native-20261203-round1.log`、`native-20261203-round2.log` 及 `native-20261203-round2.json`。兩輪 PID **20276**、CDP target **CF96433D9888DDA747BD05DB01DFC7D0** 相同，匹配視窗均為 1。自動回群標記為 `NATIVE-20261203-ROUND1`、`NATIVE-20261203-ROUND2`；訊息 ID 為 `18984cbc-aa84-4067-9f2c-6ece1630acfd`、`5aeacc4b-34b1-424b-87b1-3256e4bedf97`。已核對實際檔案與日誌，不只採信模型結論。

早期背景檢查占鎖失敗保留於 `trae-static/latest-group.json`，修復後兩輪通過。驗收解析原先只支援 TAP `# pass`，補上 Node `ℹ pass` 後直接承接已完成第一輪，未重複執行。首次 Vite 頁面空白未確定產品根因，最終以正常原始碼靜態建置啟動 Electron。歷史工具審批拒絕未被繞過。

## 邊界與清理

- Trae 仍為實驗功能，本機版本成功不保證未來 UI、其他系統或帳號；原生審批與工作區信任仍由使用者處理。
- 復原自動化涵蓋匹配／舊結果、忙碌、活動任務及重複確認；真實介面驗證 idle 檢查；後續補充完成原生任務執行期間停止等待、適配器程序異常退出後的結果確認與復原（見下文）。未實演 Trae 本身崩潰或系統斷電。不能承諾停止原生執行或回滾外部副作用。
- 群成員失敗、中斷、取消、重啟、重複回傳和目錄競爭為自動化覆蓋，未完成所有廠商的真實並行、斷電及長期驗收；服務租約不能阻止外部軟體自行寫入。
- 程序若在短狀態鎖臨界區崩潰，可能保守阻塞，未提供盲刪鎖入口；舊記憶日誌缺少有效雜湊時也可能拒絕撤回。
- 無獨立人工視覺簽收；有原生互動腳本與代理截圖檢查。關於對話框來源顯示有元件及 preload 測試，原生執行來源有實際驗證。

使用隔離 profile，保留有效證據及複驗腳本。測試 Electron 與服務已結束；Trae 專用視窗在完成且草稿為空後關閉，見 `cleanup.json`。

## 續驗：真實取消、適配器異常退出與重啟

2026-12-03 16:45–16:52（北京時間）補充驗收；先執行復原相關 3 個測試檔案、10 項全部通過，記錄 `recovery-preflight.log`。本輪未新增產品程式碼、打包或更新安裝版。

證據目錄 `.local/reliability-20261203/trae-recovery-live/`：`report.json`、`restart-report.json`、`cleanup.json`。任務皆由原生 CustomBot 群聊派送，未手動貼入 Trae。

1. **停止等待**：點擊原生群聊「停止本輪」，鎖由 dispatched 轉為 uncertain；提前確認復原得到 HTTP 409。Trae 繼續原命令，等待 45 秒後獨占建立 `RECOVERY-CANCEL-1796287622943.json`。匹配任務 `da4a624a-9c01-4017-9515-9b1625e1c38a` 的結果、核對檔案，再於原生設定勾選確認解除占用。
2. **適配器異常退出**：第二輪派送後，只終止測試適配器 PID 4000，未終止 Trae；dispatched 鎖保留，提前復原遭拒。原生任務建立 `RECOVERY-CRASH-1796287723868.json`，任務 `9f75e6d1-cdfd-492c-ab58-38f45e6294a4` 結果匹配後，經同一介面確認復原。
3. **重啟不重放**：結束測試服務與 Electron，再以同一隔離 profile 重啟原生應用。30 秒檢查中，兩條原始任務歷史保留，working=false、busyBotId=null，未新增 active.json，兩個檔案內容不變。

兩輪 Trae 均為 PID 38652、target `C8240721A0B1E5A4ADF42A169070935F`。檔案以 `flag:'wx'` 禁止覆蓋，復原前後內容一致，回執均為 matched-result。取消的群任務不改寫為成功，也不自動向群聊補發完成訊息；原結果保留於復原入口和回執。第二輪功能斷言完成後截圖逾時，另記 captureError，未重跑任務；重啟截圖成功。

這是停止等待、適配器程序異常退出與**復原完成後正常重啟**驗收，不是執行中整個服務崩潰、Trae 本身崩潰或斷電復原。30 秒觀察也不能證明長期穩定、多廠商真實並行或其他平台通過。
