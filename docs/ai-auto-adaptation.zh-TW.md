# AI 工具自動適配：調研與本機實測

日期：2026-11-30（北京時間）。本輪為需求分析、原始碼核對和真實呼叫實驗，尚未實現新的統一掃描按鈕，也未建立正式 Bot。

## 結論

可以實現“設定 → 自動適配 → 掃描 → 使用者選擇 → 驗證 → 建立 Bot”，無需重新實現各廠商排程系統。複用已有驅動、ProviderRegistry、連線檢查和 Bot 建立鏈路，補充統一發現與建立嚮導。支援未識別工具手工配置，但任意 GUI 軟體或任意 CLI 不會因此自動變成可控 Agent：需要原生驅動、ACP 或相容 API。

## 實測結果

2026-11-30 11:48–11:50，使用當前 CustomBot 驅動；可用專案分別完成“只回復 OK”和排序求和 JSON 兩次真實模型請求。JSON 均為 sorted=[2,2,5,7]、sum=16。

| 工具 | 版本/發現情況 | 本輪結果 | 適配判斷 |
|---|---|---|---|
| Codex | CLI 0.171.0-alpha.13.2，Windows Store 應用內 | 兩次通過 | 複用原生 codex 驅動 |
| Hermes | 0.21.3，LocalAppData/hermes/bin | 兩次通過 | 複用 hermesAgent / ACP |
| DeepSeek Harness | 0.2.2-rc.5，桌面包 resources/runtime/cli/bin/dsh.cmd | 兩次通過 | 複用 deepseekAgent；需補桌面包發現規則 |
| WorkBuddy | 內建 CLI 2.176.0 | 兩次通過 | 當前專案已有包裝器 + customAcp；屬於內部執行時整合，升級需迴歸 |
| Trae CLI | 0.217.0 | 版本通過，真實呼叫 Authentication required | 能接 ACP，但當前不能直接使用；需完成 CLI 認證後重測 |
| Trae CN 桌面 | 登錄檔 3.4.25，D:/Trae CN | 本輪只確認安裝，未傳送桌面任務 | 專案已有實驗桌面適配；不得與官方 CLI 或本輪成功項混淆 |
| Claude Code | PATH、常見安裝目錄未找到 CLI | 未呼叫 | 有配置目錄不等於已安裝；需要指定現有 CLI 路徑或安裝登入 |
| Ollama | 登錄檔 0.40.18，11434 API 返回 200 | models=[] | 服務可訪問，但當前未提供可呼叫模型 |
| LM Studio 預設埠 | 127.0.0.1:1234 | 連線失敗 | 不能斷言未安裝；預設地址沒有可訪問服務 |
| 騰訊 CodeBuddy CN | 登錄檔 1.106.1 | 發現 IDE，未找到 codebuddy CLI | 官方 CodeBuddy Code 支援 ACP；本機 IDE 安裝不證明該 CLI 可用 |
| Cherry Studio | 登錄檔 2.1.8 | 僅安裝發現 | 未驗證對外 Agent 介面，不能列為可呼叫 Bot 引擎 |
| 本地 CodeBuddy 專案應用、Codex-X | 登錄檔發現多個安裝 | 未驗證對外 Agent 介面 | 不與其底層模型/CLI 重複認定為可呼叫工具 |

現有發現器未找到這些內建驅動對應的 CLI：Grok、Gemini、Kimi、Droid、Cursor Agent、OpenCode、Qwen、Cline、GitHub Copilot、Command Code、Kiro、Devin、OMP、Mistral Vibe、pi、Antigravity、Muse Code。結論僅限當前 PATH 和已知目錄，不是全盤未安裝證明。

設定對應 31 個驅動定義，包括 9 個無 CLI 的 API 驅動和 Custom ACP。API 項包括 Grok、OpenAI-compatible、MiniMax、Mistral、Cerebras、Groq、Greenference、ModelGo、Meta Muse。它們是接入能力目錄，不是已安裝或已認證列表；本輪未替使用者購買、登入或批次呼叫這些雲 API。

## 可直接複用的程式碼

| 現有模組 | 能力 | 本次需要補的部分 |
|---|---|---|
| server/env-path.ts | augmentedPath、findCliCandidates、Windows shim 解析 | 桌面包入口、候選來源、多個版本展示和去重 |
| server/drivers/builtIn.ts | 廠商驅動目錄 | 發現後設資料，避免再維護一套驅動列表 |
| server/drivers/acp/core.ts、custom.ts | ACP 會話、模型、許可權、事件 | 已支援工具儘量只補啟動配置 |
| server/cli-probe.ts | 有時間限制的 --version 身份檢查 | 不將版本檢查等同模型成功 |
| server/engine-check.ts | 短真實請求、超時、錯誤歸類 | 選擇後驗證、費用提示、可取消進度 |
| server/harness/registry.ts | 引擎生命週期和例項載入 | 複用，不新建排程器 |
| server/local-ai-apps.ts、src/components/LocalAiApps.tsx | 本地 WorkBuddy/Trae 掃描、連線、檢查 | 目前僅兩類；擴充套件為統一入口 |
| server/routes/instances.ts | 例項配置儲存、忙碌保護、連線介面 | 批次選中結果、穩定標識、建立事務/補償 |
| 現有 Bot 建立路徑 | Bot 持久化和引擎繫結 | 成功驗證後建立 Bot，並返回已有/新增/失敗狀態 |
| openai-compat、docs/custom-engines.md | 自定義相容 API 與 ACP | 補普通使用者可操作的手動新增嚮導 |

當前 local-apps POST 只建立引擎例項，檢查由前端隨後呼叫；沒有自動建立 Bot。現有“匯入設定”的 setup-import 主要匯入 Skill/MCP 等內容，與發現可執行 AI 引擎不是同一件事。

## 推薦互動和狀態

1. 設定中提供“自動適配”主入口，掃描 PATH、已知安裝位置、軟體註冊資訊、應用託管 CLI；掃描本身不傳送付費模型請求，不執行未知程式，不做全盤遍歷。
2. 結果列表展示名稱、路徑/來源、版本、接入方式、狀態與下一步。區分“已發現，待驗證”“需要登入”“缺少元件/模型”“驗證失敗”“已驗證可用”“實驗性”。
3. 使用者勾選後才發短連線檢查，提示會使用原賬號額度；分別返回結果，不讓一個超時阻塞其他工具。允許取消和重新檢測。
4. 驗證通過後選擇模型與 Bot 名稱，建立繫結到引擎例項的 Bot。同一路徑/賬號已有例項時複用；重複點選不會重複建立；部分失敗逐項呈現。
5. “手動新增”提供已有廠商 CLI、通用 ACP、相容 API 三種方式。可填寫路徑/引數/工作目錄/環境變數或 URL/金鑰/模型；完成同一套驗證後建立 Bot。普通指令碼/純 GUI 標為需專用適配，不假裝通用支援。

## 主要難點與設計決定

- **發現與呼叫分開。** DeepSeek 當前能呼叫卻不在 PATH；桌面程序的 PATH 也可能落後於安裝狀態。掃描候選保留來源，明確區分未找到和不支援。
- **認證與計費。** CLI 登入、桌面個人訂閱、API Key 並不互通。Trae 本輪就是“程式存在但需要認證”。沿用工具自己的登入路徑，不掃描並批次複製使用者金鑰。
- **協議能力差異。** ACP 可統一傳輸，但模型列表、恢復、取消、檔案/工具許可權和完成事件仍不同。複用現有廠商差異處理；短文字通過不能保證程式設計工具、圖片或長任務通過。
- **Windows 啟動相容。** exe、cmd、Node 指令碼、嵌入式 Python 和 Electron 的啟動方式不同；複用 resolveCliSpawn/spawnCli。需要處理路徑空格、子程序樹和應用升級後的路徑變化。
- **建立一致性。** 引擎成功但 Bot 建立失敗時提供重試和明確狀態；併發建立需要真實互斥/冪等保障，不能依賴提示詞。已有例項和使用者配置不能被掃描覆蓋。
- **GUI 是獨立實驗檔。** 沒有穩定 API/CLI 的應用不放進“直接可用”。Trae 桌面現有實驗實現另行驗收；不在本輪重複操控使用者視窗。

採用方案：小範圍適配現有上游機制，不引入新 Agent 框架。ACP Registry 可作為後續發現後設資料來源，但不在每次掃描時自動下載並執行裡面的程式，也不把登錄檔條目當本機安裝證據。Registry 為 Apache-2.0，各工具許可證獨立；本輪未引入其程式碼或依賴。

## 證據、驗證邊界與基線

- 原始實測：`.local/ai-adaptation-audit-20261130.json`；可重複實驗指令碼：`.local/ai-adaptation-audit-20261130.mjs`。
- 自動化：`pnpm exec vitest run server/local-ai-apps.test.ts server/engine-check.test.ts server/drivers/acp/custom.test.ts server/drivers/acp/deepseek.test.ts`，4 檔案、68 測試通過。這些主要為隔離測試，不代替上述真實請求。
- 使用臨時 CustomBot 資料目錄和空任務目錄，Hermes/DeepSeek 配置複製到臨時引擎目錄後驗證，結束已刪除。Codex/WorkBuddy/Trae 仍使用原生登入來源，原生程式可能保留執行日誌；未修改現有專案內容、正式 Bot 或登入設定。
- 本輪沒有 UI 修改，因此未做元件/瀏覽器/桌面介面驗收；未驗證多輪工具操作、取消恢復、圖片、完整程式設計任務、macOS/Linux，也不承諾它們通過。
- CustomBot HEAD：74bcbf9976815d24aa678d556ab9cbcbf30c8dfa；大量原始碼為既有未跟蹤檔案，LICENSE 已修改。上游本地映象 HEAD：868a4746d4a6875476501cde7114ab06ad2078d2，electron/main.mjs 有既有修改。未覆蓋、提交或建立分支。
- 上游 OSS 為 Apache-2.0；enterprise 與品牌資產需按各自條款處理。本輪僅核對已有程式碼，無新增第三方依賴。上述基線是本地 checkout，不宣稱最新遠端提交。

## 官方資料（查閱於 2026-11-30）

- [上游自定義引擎](https://github.com/milind-soni/OpenMausBot/blob/main/docs/custom-engines.md)
- [DeepSeek ACP](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/acp/acp/README.md)
- [Trae CLI ACP](https://docs.trae.cn/cli_agent-client-protocol)
- [CodeBuddy Code ACP](https://www.codebuddy.ai/docs/cli/acp)
- [ACP Registry 與許可證](https://github.com/agentclientprotocol/registry/blob/main/README.md)
