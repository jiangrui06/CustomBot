# 工作區互動決策

2026-12-31

聊天、建立助手、專案和知識庫共用工作區。以往側欄只有加號，快速鍵和選單的建立行為不同。空白對話的建議也沒有說明點擊後會做什麼。這裡統一建立入口，讓使用者在傳送前檢查草稿，在切換角色前確認是否取代已編輯的內容。

沿用現有 Sidebar、NewBotDialog、MausAvatar、草稿儲存和佈景主題變數。預設明暗主題調整導覽和層級，其他外觀保留原配色。參考使用者提供的夥伴圖鑑，自繪向量頭像，已上傳的圖片繼續優先。角色預設不切換模型和權限。專案篩選不改變成員選擇，搜尋失敗保留本機結果。

繼續維護專案內的 React 元件和 CSS。整頁搬用第三方介面會引入獨立導覽狀態和素材授權問題，新增元件庫也會增加主題適配成本。這次沒有引入第三方程式碼、圖片、字型或相依套件。

驗證時檢查兩種建立入口、中文輸入法、清除和重試、跨對話草稿、成員選擇、窄視窗與明暗主題。使用隔離設定執行 Chromium 和 Windows Electron，模型服務使用本機測試端點。

- [Microsoft · Navigation design basics](https://learn.microsoft.com/en-us/windows/apps/design/basics/navigation-basics)
- [Linear · Search](https://linear.app/docs/search)
- [W3C · Dialog (Modal) Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- [W3C · Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
