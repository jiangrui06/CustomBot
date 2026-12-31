# CustomBot · 專案群組使用圖解

[專案首頁](README.zh-TW.md) · [使用手冊](custombot-guide.zh-TW.md) · [简体中文](showcase.zh-CN.md) · [English](showcase.en.md)

跟著「城市漫遊設計組」走一遍工作流程。以下四張截圖取自 0.1.6 原始碼執行的桌面版面，使用隔離資料和測試引擎。圖中的旅行產品僅是對話範例。

## 邀請合適的助手加入群組

在桌面進階模式開啟「助手庫」，依名稱或角色搜尋。可以先私聊確認各自擅長的工作，再建立專案群組、指定負責人。範例中的 Codex 負責實作，WorkBuddy 分析資料，ZCode 測試與審查。

![助手庫中的四張卡片顯示頭像、名字和角色](media/group-crew.png)

## 從一項決定接著討論

群組裡同時在討論路線、地圖與窄螢幕顯示。點「4 則回覆」，右側只看與首頁方案有關的對話。選「在群組追問」會回到群組輸入框，送出前還能修改問題。

![主對話列出行程表和景點清單，右側是首頁方案的四則回覆](media/group-topic.png)

## 核對任務交給了誰

開啟「群組詳情 → 交接」，比對主助手指派的任務和成員回覆。收到回覆後，再到「檔案」確認成果。想單獨追問時，從「成員」進入私聊。

![交接面板列出主助手的三次指派和成員回覆](media/group-handoffs.png)

## 檢查交付的檔案

右側可找到「周末行程.md」與「景点清单.csv」。清單來自目前對話已載入的訊息。文字預覽最多顯示前 64 KB，核對完整內容時請開啟原附件。截圖使用可選的「湖畔夜話」佈景主題。

![湖畔夜話佈景主題下，右側檔案欄列出行程和景點表](media/group-lake.png)

## Windows 0.1.5 實錄與案例

[從掃描到建立群組 · 13 s](media/walkthrough.mp4) · [67 秒協作實錄](media/three-bot-relay.mp4)

下列畫面擷取自 Windows 上執行的 CustomBot 0.1.5。開發任務使用隔離工作目錄，倉庫訂單使用範例資料。


<details>
<summary>展開舊版介面與實際專案紀錄</summary>

### 尋找本機工具

自動適配後，WorkBuddy 和 ZCode 顯示為「已發現，待驗證」。選取工具後須先驗證它能回覆，再建立 Bot。圖中已遮蔽本機安裝路徑。

![尋找本機工具](media/tool-discovery.png)

### 查看團隊成員

團隊地圖列出主助手與四個獨立 Bot。為不同專案組隊時，可以查看各助手使用的引擎。

![查看團隊成員](media/team-map.png)

### 開發發布檢查台

WorkBuddy 先定義三項計數，ZCode 使用這個介面。下圖是 ZCode 在群組內交付的函式：即使沒有失敗，全部略過仍要暫緩發布。Codex 將決定整理成 Markdown，DeepSeek Harness 再提供五組測試資料。

![開發發布檢查台](media/release-rules.png)

協調者將三個模組與五組資料串接執行。測試也抓出一個 JavaScript 型別轉換問題：巢狀陣列 `[['pass']]` 被當成成功。WorkBuddy 修正後，五組業務範例和四項輸入驗證全數通過。

本輪首次透過 Windows 批次檔啟動 DeepSeek Harness 失敗，改用已安裝桌面版內附的 CLI 入口後，成功取得五組測試資料。

### 重現並修正重複匯入

Codex 先將重複上傳後的預期順序寫成測試，WorkBuddy 改為依 ID 合併，ZCode 補測同批與歷史重複。下圖是 ZCode 的測試程式和協調者實際執行新舊版本後回傳的結果。

![重現並修正重複匯入](media/ticket-regression.png)

### 複核業務交付

WorkBuddy 算完庫存後主動附上原始訂單與補貨表，Codex 逐列檢查。A 與 C 共缺 29 件，B 的餘貨無法抵用。

![複核業務交付](media/warehouse-review.png)

### 為下一次任務保留驗收紀錄

將本輪的發布規則、工單迴歸和倉庫複核整理成三份 Markdown，匯入「開發驗收手冊」。圖中開啟的是實際儲存的發布檢查台紀錄。

![為下一次任務保留驗收紀錄](media/knowledge.png)

</details>

## 重跑三個專案的 20 項測試

在儲存庫根目錄使用 Node.js 24 執行以下命令。第一組檢查工單統計，第二組檢查發布規則，第三組驗證重複匯入修正。

```sh
node --test docs/examples/ticket-status/tickets.test.mjs
node --test docs/examples/release-check/release.test.mjs
node --test docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
```

[工單統計](examples/ticket-status) · [發布檢查台](examples/release-check) · [工單修正與舊實作](examples/ticket-import) · [倉庫輸入與輸出](examples/warehouse)
