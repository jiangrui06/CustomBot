# Kimi Code 與 ZCode 適配紀錄

## 模型清單修復（2026-11-30）

ZCode 啟動器未回應 `--version`，被健康檢查判為逾時；ACP 模型 ID 使用 JSON 字串，被共用模型探索的安全格式檢查過濾。現在版本探測直接回傳適配器版本，缺少執行檔仍失敗；模型 ID 改為包含提供方和模型資訊的穩定 SHA-256 識別碼，不放寬共用檢查，並繼續接受舊 ID 的選擇請求。

4 個測試檔案、38 項測試通過，涵蓋真實 ACP 傳輸探索模型、模型選擇映射和版本探測回歸；伺服器 TypeScript 和修改檔案 lint 通過。隔離資料真實驗收讀取到 glm-5.4、GLM-5.3-Flash，並使用探索到的 glm-5.4 ID 完成模型呼叫驗證；證據 `.local/zcode-model-acceptance.json`。目前開發預覽已透過 refresh-models 介面更新，狀態 available，模型清單已確認。未變更使用者 Bot 的預設選擇，未打包。

日期：2026-11-30。基線 `74bcbf9976815d24aa678d556ab9cbcbf30c8dfa`；保留現有變更，不建立分支、不提交、不製作安裝包。本文更新先前「尚未識別」的狀態。

## 後續修復：原生可用、適配失敗

使用者確認 ZCode 原生可聊天後，原生日誌證實免費 Start Plan 有效。先前「沒有可呼叫模型」來自適配隔離環境不完整，不能據此認定帳號沒有額度。本節取代下方早期紀錄中的 ZCode 阻塞結論，Kimi 結論不變。

修復三項遺漏：保留本機原生狀態既有 `deviceMid`，交由原生程式產生必要請求標頭（不建立新身分、不複製遙測歷史）；保留原生偏好模型的思考檔位，主動選新模型時依官方模型目錄規則補齊；向原生 CLI 傳遞已安裝應用的真實 `ZCODE_APP_VERSION`。先前依序表現為 Start Plan 查詢 HTTP 400、缺少 reasoning level、模型空回覆。

修復後真實連線檢查收到 `OK`；Windows Electron 設定頁完成掃描、選擇、驗證及保存 Bot；重複連線復用原 Bot。新 Bot 真實回覆「ZCode连接成功」，訊息記錄 `turnSucceeded: true`，不是模擬服務。驗收使用獨立資料目錄，沒有修改正式 Bot 或購買方案。22 檔案回歸：314 項通過、24 項原有 Windows 條件跳過、0 失敗。證據：`.local/zcode-fixed-acceptance/report.json`、`.local/zcode-fix-regression.json`。仍保留 4.0.0 實驗性版本範圍及原生互動確認限制，不將一次文字會話擴大為所有工具能力驗收。目前開發預覽下次連線即載入修復檔案，無需重裝。

## 實作與復用決策

- 復用 Windows 登錄、執行程序及標準安裝目錄的有限掃描，不遍歷整個磁碟，不在掃描時呼叫模型或安裝軟體。實際找到 `E:/Kimi Code/Kimi Code.exe` 和 `E:/ZCode/ZCode.exe`。
- Kimi 桌面 1.5.1 與 CLI 是不同元件。優先復用現有 CLI 與 `kimiAgent`；缺少 CLI 時，使用者選擇連線後，由現有 npm 安裝器安裝官方 `@moonshot-ai/kimi-code@2.8.1`，再執行既有驗證及建立交易。失敗不儲存服務商、不建立 Bot；取消後保留已安裝環境，重試不重複安裝。
- ZCode 桌面 4.0.0 的 CLI 0.18.0 使用自有 Protocol，不是 ACP。透過薄適配層復用 `customAcp` 與已安裝應用的原生服務、憑據解密、模型目錄及會話執行器；不新增 Agent 框架或相依套件，不自行實作鑑權，不散布廠商程式碼。
- 原生服務沒有公開獨立匯出；在隔離目錄產生臨時模組，依符號標記接入。僅接受已檢查的 4.0.0；版本或匯出改變即報錯。這是維護成本較高的實驗性連線，UI 已標示。單獨啟動內置 CLI 無法同步桌面帳號模型，也不能直接當作 ACP。
- 使用已安裝版本仍提供的相容會話介面。僅對應回合成功結束並傳回非空模型文字才算完成；ACK、工具成功、部分文字或其他回合事件皆不算驗證成功。支援模型切換、MCP 參數傳遞、工具狀態、取消、逾時及錯誤。目前僅文字輸入，不支援原生互動確認、跨程序會話恢復或桌面瀏覽器能力；遇到互動要求會停止說明，不會默默批准。
- 臨時環境只複製必要的加密憑據、服務商設定及少量帳號選擇，交由原生加密服務處理，不複製使用者 Bot、任務或聊天。退出清理；強制終止的殘留只在確認所屬程序已退出後清理。憑據不進入掃描結果或驗收報告。

查閱於 2026-11-30：[Kimi 官方 CLI 文件](https://www.kimi.com/code/docs/en/kimi-code-cli/reference/kimi-command)、[Kimi Code（MIT）](https://github.com/MoonshotAI/kimi-code)、[ZCode（Apache-2.0）](https://github.com/zai-org/ZCode)、[ZCode 協議](https://github.com/zai-org/ZCode/blob/a4b4445141eb7d3b3e99eada9292775383bfc44e/docs/zcode-protocol.md)。參考提交 `a4b4445141eb7d3b3e99eada9292775383bfc44e`；只參考及呼叫使用者現有安裝，不引入整套服務框架。

## 驗證與限制

- 相關回歸 22 個檔案：311 項通過、24 項沿用安裝器測試的 Windows 跳過條件、0 失敗。包含公告、適配交易、Kimi 驅動、新增 ZCode 協議及清理測試。前後端 TypeScript 與本次範圍 lint 通過。
- 官方 Kimi CLI 2.8.1 已真實安裝及啟動；帳號回傳 `Your current subscription does not have access to Kimi Code right now`。不是掃描故障，也不能宣稱能成功建立 Bot。
- ZCode 原生服務已真實啟動並讀取帳號及模型目錄；可執行模型為空，個人 Coding Plan 回傳 `not-entitled`，Start Plan 查詢另有 HTTP 400。連線回傳可操作錯誤，不儲存假 Bot。尚未證明有權限帳號的真實成功對話、工具執行及建立 Bot。
- 成功、失敗、舊回合隔離、逾時、取消與模型選擇使用模擬原生服務驗證，不等同真實模型驗收。
- Windows Electron 設定頁驗收與截圖：`.local/kimi-zcode-acceptance/report.json`；測試明細：`.local/kimi-zcode-regression.json`。重建開發預覽，不製作安裝器。
- 設定頁實際完成掃描、分別選擇驗證、顯示原生錯誤及「無新增 Bot／服務商」檢查；手動加入 Kimi 也完成相同檢查。真實 ACP 子程序通道的成功／失敗驗證使用模擬原生服務，不冒充付費模型成功。已查看截圖，未請使用者進行人工視覺驗收。
- 自建驗收視窗、程序及驗收資料已清理；失敗調研留下的 6 個 `custombot-zcode-native-*` 目錄、2 個 `zcode-acp-wire-*` 目錄及 `.local/zcode-reference` 參考複本仍保留。自動審批拒絕遞迴刪除，原因僅為 `blocked by policy`；臨時腳本及複製的加密憑據已刪除。保留 `.local/new-ai-runtime` 官方 CLI 與複驗腳本，待帳號可用後繼續驗證。
- 完成正向真實驗收前，需先確認原生應用帳號能呼叫至少一個模型，再重新驗證。沒有代購方案或修改正式 Bot。未驗收 macOS/Linux，未執行全倉所有測試。
