# Windows 助手獨立 Node 執行環境

2026-12-04：針對使用者安裝 DeepSeek 時遇到舊 Node API 錯誤，Windows x64 桌面套件內建 Node 24.23.0 LTS 與其官方 npm。僅用於 CustomBot 自管 npm 安裝及自管目錄內的 Node CLI；不改系統 PATH、登錄、全域 npm 前綴或外部工具旁的 Node。原有外部 CLI 繼續使用原解析路徑。安裝仍嚴格檢查套件 engines，未來需要更高版本的工具會明確失敗，不繞過檢查。

## 設計依據

查閱日期 2026-12-04：[Node 官方發行目錄](https://nodejs.org/dist/v24.23.0/)、[校驗值](https://nodejs.org/dist/v24.23.0/SHASUMS256.txt)、[npm scripts](https://github.com/nodejs/node/blob/main/deps/npm/docs/content/using-npm/scripts.md)。採用維護中的 Node 24 LTS 官方 Windows ZIP，固定封存及二進位 SHA-256；Node 及第三方條款隨官方 LICENSE 分發，保留 npm Artistic-2.0 及相依套件授權。建置後記錄完整檔案雜湊，打包時複核。

重用既有 npm 安裝、自管前綴、Windows shim 解析、spawnCli/execCli 及 afterPack。未新增第二套安裝器或版本管理框架。拒絕自動修改全域 Node，避免影響其他專案；拒絕將 Electron 當普通 Node，避免原生模組 ABI 差異；不在首次安裝助手時臨時下載執行環境，避免額外網路故障點。代價是安裝套件變大，維護者需跟進 LTS 安全更新並重新驗證。僅驗證 Windows x64，其他平台維持原行為。

## 驗證邊界

自動化 88 項通過、29 項略過。真實 npm 本機 fixture 在無 Node 的子程序 PATH 下安裝成功，安裝指令碼、CLI 及 CLI 的 node 子程序均使用獨立 Node；父程序 PATH 未變更。外部工具保留鄰接 Node、無資源/不支援平台回退及不相容 engines 攔截均有測試。真實 DeepSeek 安裝、打包與桌面結果以 `.local/release-0.1.6/managed-*-report.json` 和對應記錄為準，未產生成功報告的項目不能視為通過。

不承諾所有工具適配此 Node；原生編譯工具、網路、供應商登入和配額仍可能成為獨立阻塞。此方案不會修復使用者在外部終端自行執行的 npm 安裝。

## 本輪實測結果

- 後續診斷及 DeepSeek 回歸：71 項通過、1 項略過，與上述組合回歸重疊，不相加為獨立測試數。
- 獨立真實安裝：DeepSeek Harness 0.2.2-rc.5 安裝及 `--version` 通過（`managed-dsh-report.json`）。
- 原生桌面：由打包版渲染頁呼叫應用程式安裝入口，安裝專案固定版本 0.2.2-rc.1，回傳 HTTP 200、state=available、authenticated=false（`managed-native-report.json`）。這是原生應用程式 API 流程驗收，未做人工視覺驗收或模型呼叫；不能把已安裝寫成已登入或模型可用。
- 首次打包被完整性檢查攔截：npm 巢狀相依套件被打包器過濾；修正 afterPack 完整複製並核對雜湊後重新打包。另一次測試啟動發生於套件檔案複製未完成時，啟動失敗記錄保留，不計為產品驗收失敗或成功。
