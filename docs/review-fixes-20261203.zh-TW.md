# 2026-12-03 審查問題修復與驗收

[简体中文](review-fixes-20261203.zh-CN.md) / [English](review-fixes-20261203.en.md)

於現有 D:\CustomBot、基線 74bcbf9976815d24aa678d556ab9cbcbf30c8dfa 修復原始碼/開發版 0.1.5。保留既有修改，未建立分支、提交、打包或更新已安裝版。

## 修復

1. 租約執行期 SQLite busy 不再同步等待一秒：申請回傳暫忙，由原等待流程非同步重試；釋放遇到 busy 時依原 owner 重試，保留持久化保護。其他錯誤不冒充暫忙，退出時尚未落庫的釋放仍保留占用供恢復。
2. 輪詢由 100 ms 漸增至最多 1000 ms，保留取消及原佇列，未新增排程器。
3. 進度去重比較證據快照，回合結果使用獨立副本。群聊訊息/工具異動觸發 250 ms 合併更新；結束時取消計時器、保存最終快照。附件登記不等於磁碟驗證。
4. 復用 Windows CreationDate 模式：當前 PID 建立時間晚於持久占用時間，便不能是原持有者。非同步查詢，失敗/未知時保守處理；交易外查身分、交易內核對記錄未變，仍須明確確認原工具已停。非 Windows 維持原保守邏輯，未實際製造 OS PID 重用。
5. PATH 列舉後記錄實際耗時，提供方成功也有診斷；明確拒絕連線的本機埠顯示未監聽，HTTP 錯誤/逾時仍為失敗。
6. 快取按工具/服務來源更新，撤銷消失候選並保留分項重試未涉及來源；掃描代次阻止舊回應覆蓋新結果。驗證期間候選撤銷或程式中繼資料改變則拒絕提交。
7. 回合狀態碼提供三語文案；占用顯示服務會話、任務 ID 與檢查時已占用分鐘數。

## 設計依據

2026-12-03 查閱 [SQLite 錯誤碼](https://www.sqlite.org/rescode.html)、[Microsoft Win32_Process](https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-process)。復用 TurnResources、SQLite、store.onChange 及既有瀏覽器程序檢查模式，無新第三方程式碼或依賴。不採逾時刪鎖或僅憑 PID 自動解鎖；建立時間為額外證據，未知身分不能當已退出。

## 自動化

14 個檔案、143 項組合回歸通過；新增診斷文案後元件 11 項通過（其中 10 項重疊）。前後端 TypeScript、開發建置通過，仍有既有大 chunk/依賴註解警告。

證據 `.local/review-fixes-20261203`：`regression.log`、`diagnostic-ui-tests.log`、`server-types.log`、`ui-types.log`、`build.log`。涵蓋真實 SQLite 子程序寫鎖、可回應等待、延遲釋放、未知/不符身分、同回合證據、來源快取與掃描競態。

## 原生桌面驗收

- `goal-native-report.json`：原生 CustomBot 群聊啟動真實 Codex 目標。隔離輔助程序持有租約資料庫寫交易時，群聊顯示等待，健康介面回應 22 ms；交易釋放後自動繼續。目標仍為 working 時已出現新增工具證據，最終檔案內容正確，真實 Node 測試 1 項通過、0 項失敗，兩份檔案自動交付群聊。寫鎖故障注入來自測試輔助程序，模型與專案執行皆為真實呼叫。
- `retry-native-report.json`：原生兩輪完整掃描、兩類分項重試、指定目錄安裝/移除檢查通過；未執行假工具、建立 Bot 或驗證模型。人工檢查截圖確認未監聽、提供方成功診斷與 PATH 實測耗時可見。

本輪未重做整機斷電、多日執行、真實 PID 重用或全部廠商矩陣；先前 Trae 當機及三廠商並行報告仍是各自版本的歷史證據。不能擴大為所有場景通過。

- `cross-codex-retry/report.json`：兩個原生 CustomBot 真實呼叫 Codex，同目錄第二任務明確等待，完整檔案時間順序正確，正常結束後共享占用為空。核對真實服務身分及會話/任務標識；已退出測試輔助程序的占用經原生介面確認恢復。
- 初次腳本只檢查檔案存在便解析 JSON，遇到建立與寫完間的瞬間而出現 Unexpected end of JSON input。改為等待完整 JSON，再用新的隔離 profile、租約庫和唯一識別重跑通過，未重放舊任務。失敗記錄保留於 `cross-codex/report.json`，不當產品 Bug 或隱藏成通過。
- 測試應用程式、服務與臨時掃描/目標 profile 已關閉或清理。登記的服務後代程序無殘留（`remaining-processes.json`、`retry-remaining-processes.json` 均為 `[]`）。保留腳本、報告、截圖、隔離雙執行個體 profile 與真實產物供複查；本輪未啟動 Trae 視窗。
