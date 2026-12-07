# 恢復上游介面

2026-11-26。依使用者最新要求直接重用倉庫內 OpenMausBot 原版介面，不再使用自訂 WorkspaceSidebar 或 ChiefIntro。App 接回 Sidebar，OptionsCardRow 接回 HelperIntro，SetupOffer 恢復直向選項。聊天回覆、思考、工具卡片和設定沿用原元件。

新增助手沿用上游 newBot 流程；專案建立及知識庫保留為原版加號選單項目，使用同一選單樣式。既有模型設定、主助手、專案群聊、知識資料及中文預設值不變。不引入依賴或複製外部程式碼；來源為本倉庫已有上游元件，授權沿用 LICENSE。先前自訂側欄設計由本次使用者明確選擇取代。

驗證：相關元件共 122 項測試通過（首次發現新增助手偏離上游行為後已恢復並重測）；完整 TypeScript/前端建置通過。真實 Chrome 驗證專案及知識對話框、搜尋與 850px 無水平溢位；真實 Electron 驗證原版側欄及新增機器人實際寫入隔離資料目錄。本次未測暗色主題及所有進階設定頁。證據見 verification/custombot-0.1/upstream-ui-*.png。測試頁面與 Electron 已關閉；開發建置已更新，執行中的舊頁面需要 Ctrl+R 重新整理。未產生安裝程式、未建立分支或提交。
