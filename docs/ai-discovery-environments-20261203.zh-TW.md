# AI 自動掃描：多環境隔離回歸（2026-12-03）

[简体中文](ai-discovery-environments-20261203.zh-CN.md) / [English](ai-discovery-environments-20261203.en.md)

範圍為既有 Windows 探索能力，未新增廠商、框架或全碟搜尋。原始碼 0.1.5，基準 `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`。未修改系統 PATH、登錄檔、ACL、正式聊天或廠商帳號，未產生安裝包。

隔離測試涵蓋帶引號及中文/空格/括號/& 的 PATH、自帶副檔名的命令、同名目錄、遺失檔案、重複及大小寫路徑、安裝與移除後重掃。修復原名解析、檔案判斷及去重。臨時目錄模擬使用者、系統和 32 位安裝位置，不表示實際驗證不同系統或架構。

多份 WorkBuddy 自動掃描優先完整執行環境，手動指定則尊重所選版本並顯示缺元件；不修改輸入清單。指定資料夾掃描的 Kimi 不再借用外部 PATH。Claude、Cursor、Antigravity 桌面版不冒充 CLI。EACCES 僅對臨時路徑注入，沒有變更 ACL。

Ollama/LM Studio 模擬 HTTP 401/403/500/503、無模型、畸形模型清單、逾時/拒絕連線/拒絕重新導向。修復 null 條目使有效模型遺失的問題；錯誤不產生成功連線狀態。故障是注入回應，不是實際網路故障延遲測試。

復用既有掃描器與適配器，無新增第三方實作。新增 `server/ai-discovery-environments.test.ts` 和 `server/ai-discovery-services.test.ts`。假 exe/cmd 只驗證探索，不證明執行、登入或模型成功。

證據在 `.local/discovery-environments-20261203`：`before.log`（最初 7 失敗/8 通過）、`services-before.log`（畸形清單失敗）、`final-tests.log`、`typecheck.log`。原生桌面證據為 `native-report.json`、`native-scan.png`。

最終 9 個檔案、92 項通過、17 項按平台條件跳過；後端 TypeScript 通過。新增兩份測試共 26 項。原生 Electron 連續兩輪耗時 1384/1254 ms，各 11 個候選，包含 1 個假 Codex 路徑樣本，不同真實 Codex 安裝分別保留。辨識 Hermes、Codex、DeepSeek Harness、ZCode、Kimi Code、WorkBuddy、Trae；Antigravity 缺執行環境、Ollama 無模型，僅代表當時本機狀態。

每輪 ID 無重複，指定資料夾僅返回樣本，移除後為空。未執行假程式、未發送適配驗證 POST、未新增 Bot；應用、服務、臨時 profile 與安裝目錄已清理。前端未改，使用既有建置與本輪原始碼服務。首次驗收腳本漏點「添加 Bot」頁籤，修正後通過，該定位逾時不是產品掃描失敗。

真實掃描使用獨立 profile，讀取本機安裝清單並加入臨時路徑樣本，不驗證連線、不建立 Bot。未全面驗證 macOS/Linux、企業群組原則、網路磁碟、真實權限限制、不同 Windows 版本或所有安裝器。登錄檔視圖與開始功能表沿用既有邏輯，未修改真實登錄檔建立場景。未更新已安裝版。
