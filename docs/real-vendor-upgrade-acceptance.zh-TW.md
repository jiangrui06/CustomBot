# 真實供應商版本切換與恢復驗收

日期：2026-12-04。範圍為 Windows 目前原始碼開發桌面，未打包或更新 CustomBot 已安裝版。沿用上一輪 124 項自動化基線；本輪認證錯誤修正另跑 47 項相關回歸及後端型別檢查。以下供應商呼叫未以模擬引擎替代。

## Codex：通過

由 registry.npmjs.org 將官方 `@openai/codex@0.171.0` 安裝至 `.local/real-upgrade-vendors/v171`，與本機真實 0.172.0 比較。保留套件來源、完整性欄位及兩個 EXE 的 SHA-256。未執行供應商自動更新器或替換正式安裝；本項證明真實版本切換及舊路徑失效後的應用恢復。

1. 隔離 CustomBot 原生 Electron 探索設定中的 0.171.0，從介面進行真實模型驗證：HTTP 201、verified=true。
2. 從同一原生提供方設定切換至 0.172.0，再驗證：HTTP 200、verified=true、existing=true，Bot ID 與連線 ID 不變。
3. 僅暫時移走隔離安裝的舊 EXE，使路徑真實失效。掃描保留原連線並標記 path-missing；透過桌面修正到新版，再次真實驗證成功，重用原 Bot。

三次檢查皆使用隔離 Codex home；僅複製授權帳戶 auth.json，未複製使用者專案、會話、MCP 或自訂設定。使用 gpt-6-astra 設定；真實回覆驗證通過不代表工具開發能力通過。結束後複本 auth.json 已移除，原檔雜湊未變，隔離舊 EXE 已還原。

## WorkBuddy：探索與恢復通過，模型成功呼叫受登入阻塞

實際桌面版本 37.10.3-43，CLI 2.176.0。原生設定將失效連線修復到真實已安裝執行環境，版本命令成功。空白隔離 home 未登入，真實 ACP 呼叫回傳 Authentication required，不能標為模型成功。

既有分類漏掉這項原生錯誤；已補齊 Authentication required、authentication_required、auth_required 並回歸。原生桌面複測回傳 HTTP 422、reason=signed_out，顯示登入指引，未新增 Bot。未複製 WorkBuddy 正式聊天資料庫或遷移登入資訊。

## 證據與限制

證據目錄：`.local/real-vendor-upgrade-evidence/`。

- `report.json`：兩版本真實模型結果；首輪 WorkBuddy 記錄腳本誤用 fetch status 屬性，保留該腳本錯誤，不能把整輪標為全通過。
- `recovery-report.json`：舊路徑失效、原生修復、第三次真實驗證與憑據清理。
- `workbuddy-auth-report.json`：修正後真實登入失敗分類及介面複測。
- `package-provenance.json`、`workbuddy-version.json`：來源、版本、雜湊。
- `.local/real-vendor-auth-regression.log`、`.local/real-vendor-typecheck.log`：自動化與型別檢查。

未測供應商自動升級器、WorkBuddy 兩個真實版本間升級、WorkBuddy 隔離帳戶登入後成功呼叫、Trae 新舊版本升級或慢磁碟/防毒干擾。測試服務與視窗已退出，保留可重現的軟體副本及去識別結果。未提交、建立分支或打包。
