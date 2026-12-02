# CustomBot · 多個 AI 工具，一個專案群組

把電腦上的 **Codex、Hermes、DeepSeek Harness、ZCode、WorkBuddy** 接到同一個 Windows 工作台。每個工具都能成為獨立的 Bot。你可以單獨與它交談，也可以邀請多個 Bot 加入專案群組，分工完成同一項交付。

[下載 Windows 版](https://github.com/jiangrui06/CustomBot/releases/latest) · [協作紀錄](showcase.zh-TW.md) · [简体中文](../README.md) · [English](README.en.md)

![CustomBot 實機畫面，左側同時列出五種 AI 工具](media/multi-tool-workspace.png)

*左側列出已連接的成員，右側是目前選取的 Miso。進入專案群組後，成員可以在同一段對話中領取任務、回報與交接。*

## 三個工具如何一起交付 CSV 匯出？

營運人員需要在週會前，只匯出看板上高優先級的任務。

| 成員 | 工作 | 交接成果 |
| --- | --- | --- |
| WorkBuddy | 定義欄位、順序與篩選規則，並參與審查 | 交給 Trae 的實作規格 |
| Trae | 實作依目前篩選結果下載 CSV | 交給 DeepSeek 的可測功能 |
| DeepSeek Harness → Trae → DeepSeek Harness | DeepSeek 編寫 36 項 CSV 測試；遇到 Windows 權限限制後，交由 Trae 執行，再讀回紀錄核對 | 34 項看板回歸與 36 項 CSV 測試的結果 |

![真實專案群組中的工作回報與交接](media/collaboration-handoff.png)

範例專案的 70 項測試全部通過。瀏覽器中匯入六筆示範資料，重新整理後仍保留；篩選後匯出的 CSV 正好包含三筆高優先級任務。[成果截圖](media/operations-board.png) · [測試輸出](media/csv-test-results.txt)

## 建立自己的 AI 專案群組

前往 **設定 → AI → 新增 Bot → 自動適配**，選擇已安裝的工具。可攜版可指定資料夾，也可手動輸入 CLI 或相容 API。驗證回覆後建立 Bot，再選擇群組成員與工作目錄，寫清楚交付條件。各工具沿用自身帳號、模型、額度與審批機制。

CustomBot 以 [OpenMausBot](https://github.com/milind-soni/OpenMausBot) 開源版為基礎，適配 Windows 工具探索與連線、安裝精靈及線上更新。Electron 處理桌面操作，本機服務管理程序與工作階段，專案與聊天資料按使用者保存。

[Windows x64 發行頁](https://github.com/jiangrui06/CustomBot/releases/latest) 提供安裝程式及 SHA-256。安裝程式尚未簽署。0.1.4 及更早版本需手動升級一次，自 0.1.5 起可在應用程式內檢查本儲存庫的更新。
