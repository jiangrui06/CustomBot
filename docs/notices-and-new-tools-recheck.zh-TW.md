# 公告測試與新工具複驗

日期：2026-11-30。本記錄更新此前自動適配驗收中的公告失敗狀態。

## 公告修復

原 34 項失敗不是 34 個獨立的運行故障：多數測試仍硬編碼 MausBot/OpenMausBot 品牌，而當前文案已是 CustomBot；部分測試依賴 Boat 推廣的可變全局狀態，首次運行與前一個測試運行後結果不同；還有斷言繼續要求已刪除的 Grok 遷移引導優先出現。

修正 `AppNotices.test.ts` 中的品牌、優先級與隔離前提，顯式開啟測試所需的推廣 fixture，並在測試前後恢復 CustomBot 默認禁用狀態；增加默認禁用且不產生推廣事件的迴歸檢查。實際 Boat 郵件協議保留原提供方字符串，沒有改成 CustomBot 活動。擴展迴歸還修正 `announcement-history.test.ts` 對禁用活動“仍有效”的過期斷言。未恢復舊彈窗、未啟用被禁用的推廣，也未跳過失敗用例。

## 驗證

- 13 文件、252 項測試全部通過，其中 AppNotices 為 119/119；包含公告隊列、歷史、遠程公告、對話框和自動適配迴歸。
- 前後端 TypeScript 與本次修改範圍 lint 通過。此次只改測試，無產品資源變更，不重複生成發佈資源。
- 真實 Windows Electron：首次啟動無 Grok 遷移彈窗；自動適配 Codex、手動 WorkBuddy 真實模型驗證與創建通過，重複提交複用通過。兼容 API 仍使用本地模擬模型，只證明 UI/HTTP 路徑。
- 獨立公告桌面驗收檢查真實公告展示、點擊“暫時不用”、保存關閉狀態、刷新後不重複顯示；結果見 `.local/ai-adaptation-acceptance/notices-desktop-report.json`。
- 未執行全倉所有測試、macOS/Linux 或所有云公告的真實賬號場景。未生成安裝包、未提交或創建分支。

## 新下載工具的識別結果

| 工具 | 本機證據 | 當前自動適配結果 |
|---|---|---|
| Kimi Code 1.5.1 | `E:/Kimi Code` 桌面安裝與運行進程；已核對桌面包版本 | 未列入掃描結果。PATH 和既有已知路徑未找到獨立 Kimi CLI，不能僅憑桌面安裝創建 Bot |
| ZCode 4.0.0 | `E:/ZCode`；內置 `resources/glm/zcode.cjs --help` 成功，CLI 版本 0.18.0 | 未列入掃描結果。內置 CLI 暴露 ZCode Protocol app-server；當前項目沒有此協議驅動，不能當通用 ACP 接入 |
| Kimi 桌面舊登記 | 註冊表仍指向 LocalAppData/Programs/kimi-desktop/Kimi.exe，但文件不存在 | 不作為已安裝可調用工具；不是此次新安裝的可靠證據 |

現有生產掃描返回 Codex、Hermes、DeepSeek Harness、WorkBuddy、Trae，以及無模型的 Ollama。掃描結果不等於真實調用通過；本輪沒有重新調用 DeepSeek、Hermes、Trae，也沒有替用戶安裝 Kimi CLI 或實現 ZCode 驅動。

官方 [Kimi CLI 文檔](https://www.kimi.com/code/docs/en/kimi-code-cli/reference/kimi-command)說明其 ACP 模式；桌面與 CLI 是不同安裝入口。ZCode 的結論來自本機當前版本幫助輸出，不推斷未來版本能力。查閱日期同本文。

證據：`.local/ai-adaptation-acceptance/final-recheck-tests.json`、`report.json`、`new-tools-scan.json`、桌面截圖。臨時驗收使用獨立數據目錄，結束清理自建進程、窗口和數據，保留複驗腳本和報告；沒有修改用戶正式 Bot 或原有軟件。
