# CustomBot

**讓本機的 AI 工具在同一個專案群組裡分工、交接與交付。**

[下載 Windows x64 安裝程式](https://github.com/jiangrui06/CustomBot/releases/latest) · [简体中文](../README.md) · [English](README.en.md)

CustomBot 是以 [OpenMausBot](https://github.com/milind-soni/OpenMausBot) 開源版為基礎的 Windows 桌面工作台。已安裝的工具可以各自成為 Bot，沿用原本的帳號、模型與權限。

![CustomBot 專案群組中的工作交接](media/collaboration-handoff.png)

## 交付案例：營運看板的 CSV 匯出

營運人員需要在週會前匯出高優先級任務。我們在本機執行的看板匯入六筆示範資料，重新整理後確認仍保留，再篩選並下載 CSV。逐筆核對後，檔案只包含三筆高優先級任務。

![使用六筆示範業務資料的本機任務看板](media/operations-board.png)

WorkBuddy 編寫規格並審查匯出規則，Trae 實作並執行測試。DeepSeek Harness 編寫邊界測試，遇到 Windows 權限限制後將執行工作交給 Trae，再讀取紀錄確認結果。本輪重跑 **70 項範例專案測試，全部通過**，包含 34 項看板回歸及 36 項 CSV 測試。[協作紀錄](showcase.zh-TW.md) · [測試輸出](media/csv-test-results.txt)

## 使用流程與架構

1. 從 **設定 → AI → 新增 Bot → 自動適配** 尋找工具。探索來源包含命令路徑、Windows 登錄資訊、捷徑與已知安裝目錄。可手動選取可攜版所在資料夾。
2. 選擇工具並驗證回覆後建立 Bot。缺少執行環境或本機服務尚無模型時會顯示原因，也可手動填入 CLI 或相容 API。
3. 指定工作目錄，將成員加入專案群組並分派任務。工具活動、TXT／Markdown 知識與專案記憶可供後續交接。

Electron 負責視窗、系統匣、通知與更新。本機服務負責工具探索、提供方設定、子程序與工作階段。Bot、工作目錄與聊天紀錄保存在使用者資料目錄。本儲存庫提供 Windows 發行版與實作案例；CustomBot 的適配工作集中在 Windows 工具探索、連線流程、安裝精靈與桌面整合。

## 安裝與更新

請從 [GitHub Releases](https://github.com/jiangrui06/CustomBot/releases/latest) 下載 Windows x64 安裝程式。從系統匣退出舊版後，沿用原安裝範圍與目錄覆蓋安裝。0.1.4 及更早版本需手動升級一次，自 0.1.5 起應用程式會向本儲存庫檢查更新。安裝程式尚未簽署，發行頁附 SHA-256。模型登入、額度與連網要求由提供方決定。
