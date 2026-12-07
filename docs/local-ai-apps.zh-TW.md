# 本機 AI 軟體連線

2026-11-27。原因：開發預覽的 WorkBuddy、Trae 是個人 customAcp 設定，引用 `.local` 示範腳本，安裝版不會攜帶這些設定。

沿用 ACP 驅動、實例儲存與真實回覆檢查。唯讀掃描 Windows 常見安裝目錄、解除安裝登錄及執行中程式路徑，不遍歷整個磁碟或讀取帳號內容。使用者點「連線並驗證」才儲存連線並傳送檢查，可能消耗模型額度。區分未偵測、缺少元件、未驗證與驗證通過；可手動指定執行檔。掃描不覆寫同名連線。

WorkBuddy 使用原生執行元件與本機登入，適配器隨套件分發，無示範機絕對路徑。憑據引導留在 WorkBuddy 原生子程序內，不向 UI 回傳金鑰；相容性受元件版本影響。

Trae 使用官方 CLI ACP。桌面版已安裝不等於 CLI 已安裝；本機缺少 CLI，提供安裝及登入指引，不將固定專案桌面示範當成通用連線。不自動安裝第三方軟體。

新建主助手預設紅色，保留既有個人配色。本次不重新產生安裝包。

依據（2026-11-27）：https://www.codebuddy.ai/docs/cli/acp 、https://docs.trae.cn/cli_agent-client-protocol 、https://docs.trae.cn/cli_get-started-with-trae-cli-2 。未引入第三方原始碼或新依賴，複用本倉庫 ACP 及先前自製適配程式；維護邊界為原生元件版本與協定。

驗證：52 項自動化、前後端型別檢查及建置通過。WorkBuddy 真實回覆檢查 ok:true；Trae 缺少 CLI，未驗證其模型。完整桌面驗收另記。

桌面驗收：隔離資料的 Electron 視窗中，實際偵測 WorkBuddy 與 Trae，點擊連線並取得 WorkBuddy 真實回覆，重新偵測正常，紅色主助手與品牌圖示顯示正常。已確認 Trae 缺少 CLI 的說明與官方入口。截圖：.local/local-ai-desktop-acceptance.png；日誌：.local/local-ai-desktop-test.log。測試視窗及服務已關閉，未修改使用者機器人資料。
