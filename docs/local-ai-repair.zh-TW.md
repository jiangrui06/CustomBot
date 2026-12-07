# Hermes、DeepSeek 與 Trae 接入修復

2026-11-27。Hermes 的 Ollama 位址缺少 `/v1`，且預設 `deepseek-v4-flash:0731` 已撤下（410）；保留服務及憑據，改用服務公布的 `deepseek-v4.1-flash`，原設定已就地備份。真實連線檢查通過。

DeepSeek 桌面使用 jj 路由，但 ACP profile 原為空。已適配桌面路由到 ACP 的 acp、llm-pi-ai 入口，繼續引用原生憑據庫並備份原 patch。產品識別目前路由的憑據，預設保留會話模型。真實連線檢查通過。

官方 Windows 腳本已安裝 Trae CLI 0.217.0，保留原有命令並補上自動偵測。此版本不支援 login --from-app，需官方企業帳號登入；尚未登入成功，未完成其模型及開發驗收。

84 項自動化通過、17 項平台跳過，型別檢查及服務建置通過。Hermes 已在 `.local/repair-development-project` 實際建立模組、CLI 與交接說明。DeepSeek 的 Windows 沙箱終端仍有 ACL 限制，未放寬權限；改用檔案工具開發並由協調者獨立執行測試，不代表其終端能力已修復。首次等待審批超時是測試腳本缺少處理；後續僅允許指定產物操作。

證據：`.local/repair-real-development.log`、`.local/deepseek-repair-check.log`、`.local/deepseek-real-development-retest.log`、`.local/repair-development-tests.log` 與專案交接、工具事件。未產生安裝包、提交或分支。

來源：[Ollama 官方介面](https://github.com/ollama/ollama/blob/main/docs/api/openai-compatibility.mdx)、[Trae 官方安裝說明](https://docs.trae.cn/cli_get-started-with-trae-cli-2)，查閱日期 2026-11-27。

產物驗收：Hermes 建立 domain.mjs 與初版 cli.mjs，DeepSeek 以檔案工具修改 --help 並建立交接文件；協調者執行最終 6 項獨立測試全部通過。不包含 Trae，也不代表 DeepSeek 終端能力已恢復。
