# 群組工作區設計決策

2026-12-31 · CustomBot 9388c00

桌面側欄底部的常用入口排成兩欄，保留工具摺疊和圖示模式。群組成員清單為頭像保留固定的正方形區域，只有姓名與角色欄可以伸縮。插畫在游標停留時沿用現有頭像時鐘，依各角色眼形繪製視線和眨眼。遵循 [Windows 動效指引](https://learn.microsoft.com/en-us/windows/apps/design/signature-experiences/motion) 和 [WCAG 互動動效指引](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)，開啟減少動態效果後停用這些動效。以實際游標移入、移出和視窗縮放驗證，未新增執行階段相依套件。

使用者選擇以專案群組為入口，加入彩色頭像、話題回覆和可選的「湖畔夜話」主題。保留助手私訊、既有主題、自訂頭像與原有權限。

沿用上游 Sidebar、GroupView、群組訊息附件介面、引用回覆與既有佈景設定。寬螢幕右欄只顯示一項內容，窄螢幕改用對話方塊。未採用獨立的訊息庫或第二套傳送流程，避免草稿和權限分離。依明確的回覆引用與群組輪次標記彙整話題，舊訊息缺少關聯時保持原樣。檔案以訊息為單位授權，文字預覽限制為 64 KB。

參考 [Slack 的話題回覆](https://slack.com/help/articles/115000769927-Use-threads-to-organize-discussions) 及 [Microsoft 的自適應導覽](https://learn.microsoft.com/en-us/windows/apps/design/controls/navigationview)。僅參考官方維護的互動說明，沿用專案相依套件與選定原稿素材，未引進第三方實作或品牌圖示。維護時需要同步桌面佈景清單及通訊協定欄位。

驗證方式為元件測試、隔離服務的引用與重讀測試，以及用獨立瀏覽器設定檔檢查群組聊天、切換群組、附件、話題、助手庫、主題切換與窄螢幕。範例回覆由測試引擎產生。
