# CustomBot 0.1 Windows 預覽版驗收

2026-11-26；Windows x64、Node.js 24.20.0、Electron 43.7.9、Codex 0.171.0-alpha.13.2；上游基線 868a474。未提交、推送或建立分支。

交付 release/CustomBot-0.1.0-setup.exe（未簽名）、release/CustomBot-0.1.0-x64.zip；本機 .local/Start-Preview.cmd 使用隔離資料，可繼續體驗助手、專案及範例知識庫。

## 通過
- 最終型別檢查、生產構建；9 個回歸檔案 303 通過、2 跳過（Windows 不適用的 POSIX 權限/擁有者檢查）。另 4 個服務端整合檔案 33 通過，涵蓋取消、重啟恢復、群聊協調及私人筆記隔離；整合使用模擬 CLI，並非真實 Claude。其他草稿/建立/目錄檢查亦通過，各批次有重疊，不累加虛假總數。
- 真實 Codex 建檔、讀回；兩個 Codex 助手實際派工、建立網頁、負責人 shell 驗證；主助手透過聊天建立助手及兩人專案群。
- 真實 Codex 執行 Skill 並呼叫可控 MCP 服務，取得唯一值；停用後工具不可用，無新增呼叫。
- 瀏覽器建立知識庫、匯入 Markdown、綁定專案；真實模型回答唯一事實並引用來源。自動化覆蓋中文搜尋、更新、刪除、解除綁定、範圍及交易回滾。
- 打包桌面程式內建立助手、建立專案、送出任務，Codex 實際寫入 desktop-ok.txt 並驗證 DESKTOP-CODEX-OK。
- 真實命令等待後寫入，在等待中停止；35 秒後沒有延遲檔案，任務回到閒置。
- 480px 對話框、亮暗主題、Escape、焦點返回、錯誤草稿及綁定載入保護。
- 安裝與卸載退出 0；安裝後啟動保留助手、群聊、歷史及檔案，卸載移除程式但保留隔離資料和專案。

## 邊界
依使用者決定，Claude Code 實機與跨驅動驗收暫緩；驅動及入口保留。舊版升級、新帳號登入、所有模型/MCP 組合、中文超長路徑、多日負載及其他平台未驗收。同目錄互斥僅限應用管理回合，不涵蓋外部程序、父子目錄或任意絕對路徑。知識綁定是自動檢索/注入範圍，不是 OS 隔離。

首輪 goal 協作多了一次成員唯讀複核，沒有重複建檔，最終閒置；未承諾複雜專案輪數或費用。這是可執行預覽，不表示原 A01–A14 全部子場景或正式發布門檻通過，尤其 A06 跨驅動與升級仍待補。

已關閉測試頁面、桌面程序及服務、解除測試安裝；保留有用證據與預覽資料，未更改使用者既有 CLI 設定。

[主畫面](verification/custombot-0.1/final-home.png) · [知識庫](verification/custombot-0.1/final-knowledge.png) · [桌面交付](verification/custombot-0.1/desktop-project.png) · [證據](verification/custombot-0.1/summary.json) · [安裝](verification/custombot-0.1/install-evidence.json) · [SHA-256](verification/custombot-0.1/artifacts.json)

## 2026-11-26：語言設定更新

設定預設開啟應用程式頁，頂部可切換語言。首次啟動預設簡體中文；保留既有選擇，也可明確選擇跟隨系統。主介面、建立助手、專案群組及知識庫新增文字支援簡體、繁體、英文；未翻譯的進階內容及其他語言缺少的新增文字使用英文。

驗收：83 項自動化測試、型別檢查及正式建置通過。Chrome 英文語系驗證首次中文、三語即時切換及重新載入保存；Windows 封裝版驗證英文選擇完整重啟後保留，再切繁體及簡體成功。使用隔離資料，未呼叫模型。

[桌面語言設定](verification/custombot-0.1/language-desktop.png)。安裝程式及 ZIP 已更新；本輪未重複安裝／解除安裝測試。更新包雜湊見 language-artifacts.json，原 artifacts.json 屬於初版。
