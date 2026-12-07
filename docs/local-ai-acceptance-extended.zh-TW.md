# 本機軟體擴充驗收

日期：2026-11-27。使用本機既有元件與登入，CustomBot 設定及機器人資料使用隔離暫存目錄。未安裝第三方元件、修改使用者模型設定或製作安裝包。

Codex、WorkBuddy 的真實 JSON 排序及加總任務正確：`[2,2,5,7]`、`16`。WorkBuddy 另完成安裝位置偵測、自動設定、桌面重複驗證，設定沒有重複或覆寫。

Hermes 小任務回傳上游 Ollama HTTP 404，不能算可用。DeepSeek Harness 已安裝，但模型呼叫缺少 deepseek-official 路由 API Key。Trae 桌面已找到，traecli 未找到，未驗證模型。Ollama 本機服務回應 HTTP 200，但模型清單為空，未推理。產品已知位置與 PATH 未找到 Claude、Cursor Agent CLI，不表示整部電腦沒有其他形式的軟體。

修正連線檢查誤判：原本任何非空回覆皆視為成功，會把 Hermes 上游錯誤文字誤判通過。現在必須回覆要求的 OK 確認；其他文字傳回失敗並遮蔽密鑰。新增真實錯誤格式回歸測試。首次 Hermes ok:true 已被後續任務證據推翻。

桌面流程涵蓋不存在的手動路徑顯示錯誤且不偷偷回退、自動連線、真實回覆、重複驗證不變更設定、重新偵測及 Trae 缺元件說明。測試後關閉隔離視窗與 8911/8912 服務。

擴充自動化 87 通過、17 按平台條件跳過；修復後相關 31 項回歸通過，兩組重疊不能相加。型別檢查和服務建置結果見日誌。未驗證複雜開發任務、全部版本及其他平台。

證據：`.local/local-ai-matrix-fixed.log`、`.local/local-ai-tasks.json`、`.local/local-ai-desktop-extended.log`、`.local/local-ai-check-regression.log`、`.local/local-ai-typecheck-extended.log`。
