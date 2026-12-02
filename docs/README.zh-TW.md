# CustomBot · 讓不同的 AI 工具在同一個專案群組交付成果

CustomBot 是 Windows 桌面工作台。把你已經在用的 AI 工具接成獨立 Bot，就能在同一個專案群組分工、傳檔和複核結果。下方的開發案例由 **WorkBuddy、ZCode、Codex 和 DeepSeek Harness** 共同參與。

[下載 Windows x64](https://github.com/jiangrui06/CustomBot/releases/latest) · [實機操作短片](media/walkthrough.mp4) · [功能圖解與案例](showcase.zh-TW.md) · [简体中文](../README.md) · [English](README.en.md)

## 四個工具怎麼做出一個發布檢查台？

一批 CI 測試全數略過，可以放行嗎？這個專案要求回傳 `HOLD`。有失敗就回傳 `BLOCK`，至少一項通過且沒有失敗才回傳 `SHIP`。

| 專案成員 | 交給下一步的內容 |
| --- | --- |
| WorkBuddy | 將原始測試狀態整理為通過、失敗、略過三項計數。迴歸測試發現巢狀陣列被誤算為成功後，修正了輸入驗證。 |
| ZCode | 讀取計數，依規則判定是否放行。 |
| Codex | 將版號、決定與計數整理成可貼進發布紀錄的 Markdown。 |
| DeepSeek Harness | 提供五組端對端測試資料，涵蓋空批次、全部略過、部分失敗等情況。 |

![發布檢查台群組中的驗證修正與整合結果](media/release-check.png)

協調者在群組裡分派工作，把成員回覆的程式碼存成模組並執行。五組業務資料與四項異常輸入檢查全數通過。[可重跑的程式碼與測試](examples/release-check)

## 從修正錯誤到交接業務檔案

- **修正工單重複匯入。** Codex 撰寫重現測試，WorkBuddy 修正合併邏輯，ZCode 補上同批重複和歷史重複兩種邊界。三項測試在舊實作全數失敗，修正後全數通過。[工單範例](examples/ticket-import)
- **篩選看板並匯出 CSV。** 在較早的專案中，WorkBuddy 訂規格，Trae 實作匯出，DeepSeek Harness 撰寫 CSV 測試並交回 Trae 執行。保留的紀錄顯示 34 項看板迴歸和 36 項匯出測試通過。[歷史測試輸出](media/csv-test-results.txt)
- **核對倉庫補貨單。** WorkBuddy 讀取三筆訂單、寫出補貨表，主動把兩份檔案交給 Codex。Codex 逐列對照後，確認 A 補 16 件、C 補 13 件，B 多出的 4 件保留在原品項。[訂單與交付檔](examples/warehouse)

![Codex 在群組內向 WorkBuddy 回報逐列複核結論](media/warehouse-review.png)

## 在自己的電腦上使用

開啟 **設定 → AI → 新增 Bot → 自動適配** 掃描本機工具，也可指定安裝目錄或手動新增。選取工具、驗證回覆後建立 Bot，再選擇專案群組的成員與工作目錄。各工具沿用自己的帳號、額度與權限。

[查看工具掃描、團隊地圖、專案群組與知識庫的實機畫面](showcase.zh-TW.md)

## 專案與發行

CustomBot 以 [OpenMausBot](https://github.com/milind-soni/OpenMausBot) 開源版為基礎，在 Windows 上調整工具探索、CLI 與桌面連線、安裝精靈及線上更新。Electron 提供桌面介面，本機服務管理工具程序與工作階段，專案與對話資料依使用者保存。

0.1.4 及更早版本需手動覆蓋升級一次，自 0.1.5 起可在應用程式內檢查本儲存庫的更新。Windows 安裝程式尚未簽署，發行頁提供 SHA-256。[GitHub Releases](https://github.com/jiangrui06/CustomBot/releases/latest)
