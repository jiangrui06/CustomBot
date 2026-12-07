# 區域網路模型與工作區配置驗收

日期：2026-11-26。預設簡體中文。僅更新開發預覽，未產生安裝程式或 ZIP，未建立分支或提交。

## 決策與重用

保留 OpenMausBot 的助手、群組、模型連線、工具執行與儲存實作。僅調整既有 React/Tailwind 元件，沒有新增框架。側欄固定主助手，助手與專案分組捲動，上方搜尋與建立，下方模型連線、知識與設定。歡迎選項在寬視窗兩欄、窄視窗單欄；保留快捷鍵及原有行為。

參考（當日查閱）：[Cherry Studio](https://github.com/CherryHQ/cherry-studio) 的助手和模型分區，以及 [Open WebUI Workspace](https://docs.openwebui.com/features/workspace/) 的任務分類與建立入口。Cherry Studio 為 AGPL-3.0；僅參考互動，不複製程式碼或品牌資產，不引入依賴。Open WebUI 僅參考官方互動文件。兩者有維護中的公開專案或文件，未採用第三方版本，維護仍沿用現有元件。

## 模型連線

預覽已儲存「局域网 Gemma」及「本地模型助手」，原有助手模型不變。服務 http://192.168.50.231:8001/v1，自動發現 gemma-4-26B-A4B-it-uncensored-FP8-W8A16，服務回報 vLLM、上下文長度 131072。服務不需驗證；上游表單及驅動需要非空 key，因此沿用本地服務占位方式 not-required（不是密鑰），真實服務已接受。未改造協定或降低桌面權限邊界。

## 驗收

- 121 個相關自動化測試通過（側欄 4 項、歡迎選項 14 項）；完整 TypeScript 與前端建置通過，仍有原有分包大小/CSS 最佳化警告。
- 簡繁中文各 11922/11922 條資源覆蓋，16 種語言目錄檢查通過。
- 真實 Chrome：搜尋、建立助手/專案/知識對話框、模型連線入口，以及 850px 視窗無水平溢位通過。
- 真實服務：直接請求返回 42；應用驅動串流返回「17加25等于42。」；真實 Electron 從輸入框送出並收到「桌面连接成功。」。
- 真實 agents_find_tool 呼叫成功；檔案讀取未通過，agents_select_computer 被權限邊界拒絕，獨立開發後端沒有 Electron 私有授權。未繞過，也不宣稱本機檔案操作驗收通過。此失敗路徑仍有上游英文原始錯誤，模型生成英文不受介面語言切換控制。
- 本次未單獨驗收暗色主題、手機螢幕或長名稱壓力情境。

自動審批阻止結束舊預覽並重啟（blocked by policy），新程式碼與建置已儲存，現有視窗需退出預覽後重新開啟 .local/Start-Preview.cmd。原版 OpenMausBot 安裝未更動。證據位於 verification/custombot-0.1/workspace-*.png 及 local-model-conversation.json。
