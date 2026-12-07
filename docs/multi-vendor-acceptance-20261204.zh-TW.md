# 多供應商真實並行、檔案競爭與復原驗收

2026-12-04。CustomBot 原始碼/開發建置 0.1.6；Windows；Trae CN 3.4.28、Codex CLI 0.172.0（gpt-6-astra）、WorkBuddy 內建 CLI 2.176.0。本輪未修改產品原始碼、未打包、未更新已安裝版。

## 隔離與方法

使用新的 CustomBot profile，專案位於已授權的 `.local/trae-group-acceptance/project/PARALLEL-1796302816219/`。全部任務透過原生 CustomBot Electron 群聊輸入；API 僅用於隔離設定及讀取狀態，沒有向 Trae 手動貼上任務或搬運回覆。檔案前綴為 `MV-1796364311827`。Codex 僅暫時複製認證至隔離 home，結束刪除副本並確認原檔案雜湊未變。WorkBuddy 使用無登入憑據的隔離 home，專門驗收真實認證失敗。

任務執行本機 Node 腳本，獨占建立 started/done 檔案。外部屏障控制測試時序，不負責檔案互斥；共用計數腳本讀取後延遲寫回，未加入檔案鎖。互斥由既有產品專案租約及 Trae 原任務占用機制提供。

## 驗收結果

| 情境 | 實際證據 | 結果 |
| --- | --- | --- |
| 不同專案真實並行 | Trae 命令 PID 29248 與 Codex 命令 PID 40152 同時存活，兩個專案租約同時存在；釋放屏障後各自自動回群 | 通過 |
| 同專案同檔案競爭 | 同時提交請求，Codex 顯示等待；Trae 完成後 Codex 才開始，計數依序 0→1→2，無遺失更新 | 通過 |
| 取消與復原 | 原生群聊停止本輪後 Trae 命令仍存活，原任務 uncertain；Codex 等待。原檔案完成後，仍等到原生設定檢查並確認 matched-result 才執行；計數 2→3→4 | 通過 |
| 成員失敗與接續 | WorkBuddy 實際回傳 `Authentication required (session/new)`，未建立 started/done；同一群聊明確指定 Codex 接續，計數 4→5，失敗任務未重播 | 通過 |

取消任務 ID：`a9368c1e-07e1-4749-b34f-73eac80a2b7a`。復原透過原生設定 UI 確認，未手動刪鎖。最終原任務占用及專案租約均為空。

先執行自動化：`project-lease-store`、`desktop-project-guard`、`group-exec`、`group-tasks`、`trae-desktop-state`、`trae-desktop-recovery`，**30 passed / 4 skipped**。4 項為 Windows 不適用的 POSIX 測試；測試程序出現既有 exit listener `MaxListenersExceededWarning`，本輪未調查根因。真實驗收後獨立核對檔案順序、計數、失敗檔案不存在、復原時序及 SHA-256。

## 證據、清理與邊界

證據：`.local/multi-vendor-20261204/report.json`、`artifact-verification.json`、`server.log`、`native-member-recovery.png`；預檢紀錄 `.local/multi-vendor-20261204-preflight.log`。重現腳本 `.local/multi-vendor-20261204.mjs`，獨立核對 `.local/verify-multi-vendor-20261204.mjs`。

測試 Electron、服務及本輪 Trae 已關閉；9087/9088 無監聽，無 Trae 程序及 active.json；暫時認證副本已刪除。保留隔離資料、紀錄及有用產物。

Trae 首輪回覆夾帶與本輪無關的舊技能話題；本輪未看到對應修改證據，不能把回覆文字當成已執行操作。後續已完成根因修復及 A→B→A→B 原生驗收，見 [會話隔離修復](trae-context-isolation-20261204.zh-TW.md)；此處保留當時的並行驗收事實。

這是 **Trae + Codex 成功並行**，以及 **WorkBuddy 真實失敗復原**，不是三家均登入成功並行。接續由使用者明確指定，不聲稱自動故障轉移。取消不等於停止原生執行。本輪未涵蓋所有供應商/版本、網路中斷、系統斷電或長期穩定性。真實 Trae 程序異常終止與重啟復原另見 [崩潰復原驗收](trae-real-crash-20261204.zh-TW.md)。
