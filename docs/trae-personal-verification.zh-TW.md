# Trae 個人版接入核驗（2026-11-30）

本機 Trae CN 3.4.25 個人版可透過桌面任務處理共用專案。官方 CLI 需要企業帳號，個人版登入不能授權 CLI；MCP 是 Trae 呼叫工具的入口，不是外部呼叫 Trae 的介面。未發現官方個人版 ACP 服務。

本次由協調者在桌面提交任務，再透過共用檔案交接給 CustomBot 的 Hermes、DeepSeek 驅動。未使用舊 CDP 演示腳本，沒有新增依賴。這不是產品內無人值守群聊適配器；視窗、焦點及完成狀態變動仍有維護成本，未建立虛假的已連線狀態。

依據（2026-11-30）：https://forum.trae.cn/t/topic/44307 、https://forum.trae.cn/t/topic/605056 、https://docs.trae.cn/ide_model-context-protocol 。https://github.com/bytedance/trae-agent 為 MIT 獨立代理，需要另配模型，不能重用個人訂閱，未引入。

隔離專案 `.local/personal-trae-team-20261130`：Trae 寫費用彙總和交接；Hermes 讀交接寫 CLI；DeepSeek 讀雙方交接，以檔案工具寫測試和說明。協調者獨立執行測試，不放寬沙箱。獨立斷言放在專案外 `.local/personal-team-acceptance.test.mjs`。

已在原始碼修正 Trae 提示，安裝 CLI 後仍顯示企業帳號限制。未更新已安裝桌面版本，未產生安裝包。

## 驗收結果
Trae 桌面真實產生 domain.mjs 和交接；Hermes、DeepSeek 真實連線檢查均回傳 OK。Hermes 產生 cli.mjs，DeepSeek 產生 team.test.mjs。協調者執行 DeepSeek 的 27 項測試及獨立 7 項，共 34/34 通過、0 跳過。日誌 `.local/personal-team-final-tests.log`。LocalAiApps 元件測試 1/1 通過；提示變更未在已安裝桌面版本驗收。未產生安裝包。
