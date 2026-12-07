# Trae 個人版群聊桌面適配（實驗）

> 目前狀態（2026-12-03）：已新增安全自助復原入口，並完成 CustomBot 原生桌面群聊連續兩輪真實 Trae 驗收。以下為 2026-11-30 歷史記錄，其中尚無自助復原及瀏覽器替代驗收不再代表目前狀態。詳見 [最新實作與驗收](reliability-20261203.zh-TW.md)。

2026-11-30。目標：由 CustomBot 群聊透過既有 Custom ACP 驅動派發任務，在本機 Trae 個人版執行並自動回傳，不以人工複製任務或搬運結果代替。

沿用 ACP、群聊與權限，使用既有 Playwright 連線至本機回環 CDP。官方 MCP 是 Trae 呼叫工具的入口，並非其他軟體呼叫 Trae 的介面；企業 CLI 不等於個人訂閱。桌面方案單獨標為實驗適配，不宣稱官方個人版 API。Trae UI 更新可能破壞適配。

同一專案以固定工作區識別復用視窗，不同專案分開。同一安裝全域序列化；草稿、忙碌、多個匹配視窗均拒絕發送。單段編碼並逐字核對任務，避免原生編輯器丟失多行文字。唯一任務標識比對完成回覆，拒絕舊結果。

使用本機登入、額度與原生審批。首次信任由使用者確認，程式等待而不自動接受。已執行但未開啟協作埠的 Trae 必須先儲存並退出。停止等待不代表停止 Trae 工作；不確定結果保留鎖，需檢查原視窗，不盲目重送。目前鎖恢復仍需診斷，沒有自助恢復按鈕，不可視為穩定版。

證據位於 .local/trae-group-acceptance。已從真實群聊觸發 Trae 寫入 domain.mjs 並自動回傳。歷史錯誤保留。三助手交接已完成：Trae 寫 domain.mjs，Hermes 寫 cli.mjs 並以群聊提及自動交接給 DeepSeek，DeepSeek 寫兩份測試。協調者獨立執行 21 項測試全數通過，退出碼 0。DeepSeek 未執行 shell，不宣稱由它親自跑測試。固定專案視窗連續兩輪已完成：11:18:47–11:19:18 執行測試並保存 acceptance.log；11:19:42–11:20:06 核對並產生 reuse-round-2.json。兩輪均自動回群，分別帶 REUSE-ROUND-1 / REUSE-ROUND-2。前後均為 PID 39252、視窗 657410，協作視窗始終只有 1 個。證據：.local/trae-group-acceptance/window-reuse-evidence.json。逾時只清除逐字相同的程式自有未發送草稿，保留使用者修改及已派發內容。33 項自動化通過，新增草稿保護後狀態模組 6 項通過；前後端型別檢查通過。Electron 啟動被自動審批拒絕（blocked by policy）；以相同服務的瀏覽器群聊觸發，執行端仍是真實 Trae 桌面。未產生安裝包。

## Sources / 來源 / 来源
- Checked 2026-11-30: https://docs.trae.cn/ide_add-mcp-servers
- https://docs.trae.cn/ide_mcp-server-install-links
- https://playwright.dev/docs/api/class-browsertype#browser-type-connect-over-cdp
- Existing dependency: playwright-core 1.65.1, Apache-2.0. No new library or third-party adapter copied.
