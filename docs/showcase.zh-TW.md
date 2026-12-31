# CustomBot · 專案群組使用圖解

[專案首頁](README.zh-TW.md) · [使用手冊](custombot-guide.zh-TW.md) · [简体中文](showcase.zh-CN.md) · [English](showcase.en.md)

點開群組裡的「今日路線」，看看四則回覆如何圍繞同一項決定展開，接著回到群組追問，最後核對交付的檔案。下方是完整的 47 秒循環示範。想暫停或拖曳進度，可以開啟影片。

[播放 47 秒影片](https://cdn.jsdelivr.net/gh/jiangrui06/CustomBot@a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4) · [下載 MP4（1.3 MB）](https://raw.githubusercontent.com/jiangrui06/CustomBot/a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4) · [直接看截圖](#邀請合適的助手加入群組)

<p align="center">
  <a href="https://cdn.jsdelivr.net/gh/jiangrui06/CustomBot@a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="media/group-topic.png" />
      <img src="media/group-workspace-full.webp" width="100%" alt="完整示範。主助手和三位成員討論旅行應用程式的首頁，接著開啟行程表和景點清單" />
    </picture>
  </a>
</p>

**00:00** 認識成員　·　**00:08** 核對交接　·　**00:13** 展開話題　·　**00:23** 在群組追問　·　**00:37** 查看附件

*這段錄影和下方截圖使用 0.1.6 簡體中文桌面介面、隔離工作區和範例資料，助手回覆由測試引擎提供。*

## 邀請合適的助手加入群組

在桌面版開啟「助手庫」，依名稱或角色搜尋。可以先私聊確認各自擅長的工作，再建立專案群組、指定負責人。範例中的 Codex 負責實作，WorkBuddy 分析資料，ZCode 測試與審查。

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

## 重跑三個專案的 20 項測試

在儲存庫根目錄使用 Node.js 24 執行以下命令。第一組檢查工單統計，第二組檢查發布規則，第三組驗證重複匯入修正。

```sh
node --test docs/examples/ticket-status/tickets.test.mjs
node --test docs/examples/release-check/release.test.mjs
node --test docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
```

[工單統計](examples/ticket-status) · [發布檢查台](examples/release-check) · [工單修正與舊實作](examples/ticket-import) · [倉庫輸入與輸出](examples/warehouse)
