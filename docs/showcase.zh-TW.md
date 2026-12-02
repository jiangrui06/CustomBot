# CustomBot · 從掃描工具到交付

[專案首頁](README.zh-TW.md) · [13 秒桌面錄影](media/walkthrough.mp4) · [简体中文](showcase.zh-CN.md) · [English](showcase.en.md)

下列畫面擷取自 Windows 上執行的 CustomBot 0.1.5。開發任務使用隔離工作目錄，倉庫訂單使用範例資料。

## 尋找本機工具

自動適配後，WorkBuddy 和 ZCode 顯示為「已發現，待驗證」。選取工具後須先驗證它能回覆，再建立 Bot。圖中已遮蔽本機安裝路徑。

![尋找本機工具](media/tool-discovery.png)

## 查看團隊成員

團隊地圖列出主助手與四個獨立 Bot。為不同專案組隊時，可以查看各助手使用的引擎。

![查看團隊成員](media/team-map.png)

## 開發發布檢查台

WorkBuddy 先定義三項計數，ZCode 使用這個介面。下圖是 ZCode 在群組內交付的函式：即使沒有失敗，全部略過仍要暫緩發布。Codex 將決定整理成 Markdown，DeepSeek Harness 再提供五組測試資料。

![開發發布檢查台](media/release-rules.png)

協調者將三個模組與五組資料串接執行。測試也抓出一個 JavaScript 型別轉換問題：巢狀陣列 `[['pass']]` 被當成成功。WorkBuddy 修正後，五組業務範例和四項輸入驗證全數通過。

本輪首次透過 Windows 批次檔啟動 DeepSeek Harness 失敗，改用已安裝桌面版內附的 CLI 入口後，成功取得五組測試資料。

## 重現並修正重複匯入

Codex 先將重複上傳後的預期順序寫成測試，WorkBuddy 改為依 ID 合併，ZCode 補測同批與歷史重複。下圖是 ZCode 的測試程式和協調者實際執行新舊版本後回傳的結果。

![重現並修正重複匯入](media/ticket-regression.png)

## 複核業務交付

WorkBuddy 算完庫存後主動附上原始訂單與補貨表，Codex 逐列檢查。A 與 C 共缺 29 件，B 的餘貨無法抵用。

![複核業務交付](media/warehouse-review.png)

## 為下一次任務保留驗收紀錄

將本輪的發布規則、工單迴歸和倉庫複核整理成三份 Markdown，匯入「開發驗收手冊」。圖中開啟的是實際儲存的發布檢查台紀錄。

![為下一次任務保留驗收紀錄](media/knowledge.png)

## 重跑開發範例

在儲存庫根目錄以 Node.js 執行。兩個範例共 12 項測試，均使用 Node.js 內建測試框架。

```sh
node --test docs/examples/release-check/release.test.mjs
node --test docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
```

[發布檢查台](examples/release-check) · [工單修正與舊實作](examples/ticket-import) · [倉庫輸入與輸出](examples/warehouse)
