<p align="center"><img src="../electron/resources/custombot.png" width="88" height="88" alt="CustomBot" /></p>
<h1 align="center">CustomBot</h1>
<p align="center"><strong>在同一個 Windows 專案群組裡，讓不同廠商的 AI 分工、交接與複核。</strong></p>
<p align="center">Codex、Claude Code 等程式設計助手可以和雲端模型、Ollama 或 LM Studio 上的模型一起工作。</p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5"><img src="media/release-platform.svg" width="225" height="26" alt="v0.1.5 · Windows x64" /></a></p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/download/v0.1.5/CustomBot-0.1.5-setup.exe"><img src="media/download-windows-zh-TW.svg" width="260" height="56" alt="下載 Windows 版 · Windows x64 桌面安裝程式" /></a></p>
<p align="center"><a href="media/three-bot-relay.mp4">觀看三方接力實錄</a> &nbsp;·&nbsp; <a href="showcase.zh-TW.md">功能圖解</a> &nbsp;·&nbsp; <a href="https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5">版本說明</a></p>
<p align="center"><a href="../README.md">简体中文</a> · 繁體中文 · <a href="README.en.md">English</a></p>

## 三家 AI 接力開發一個工單統計函式

同一張工單從待處理轉為處理中，又被重新開啟，報表該計入哪一欄？在「工单汇总 · 三方接力」群組裡，主助手把需求指派給 Codex。接下來兩次交接由執行任務的 Bot 自行發起。

[![主助手指派 Codex，WorkBuddy 接手樣例，ZCode 撰寫測試，主助手回到原群組交付](media/three-bot-relay.webp)](media/three-bot-relay.mp4)

- **00:07 主助手 → Codex。** Codex 將「每張工單只計最後一次狀態」寫成 7 個驗收案例，把 `cases.json` 傳給 WorkBuddy。
- **00:24 WorkBuddy → ZCode。** WorkBuddy 實作 `summarizeTickets`，驗證 7 個案例，再把實作與案例打包成 ZIP 傳給 ZCode。
- **00:39 ZCode → WorkBuddy。** ZCode 的原生確認中斷了第一次驗收。錄製過程中調整了交付方式，由 ZCode 在回覆裡撰寫邊界測試，WorkBuddy 儲存並執行。
- **00:57 主助手 → 原群組。** 結果沿指派順序逐層回傳。主助手在同一目錄重新執行測試，並在原群組列出檔案與結果（8 項通過）。

[67 秒精華](media/three-bot-relay.mp4) · [原群組連續錄影](media/three-bot-room.mp4) · [7 個案例](examples/ticket-status/cases.json) · [實作](examples/ticket-status/tickets.mjs) · [ZCode 撰寫的測試](examples/ticket-status/tickets.test.mjs) · [先前的雙 Bot 實錄](media/chief-handoff.mp4)

本次以 E 槽隔離工作區錄製。ZCode 使用本機帳戶的 GLM-5.3-Flash；示範連線使用 low 推理層級，並將單次回覆的等待上限從 180 秒調至 600 秒。原群組隨後確認由 WorkBuddy 執行 ZCode 撰寫的測試。

## 一個專案群組，多種 AI 分工

你可以讓 Codex 寫迴歸測試，請另一位助手審查變更，再把驗收規則存入專案知識庫。每個 Bot 都能單獨設定模型、指令、MCP 工具與技能。

## 可以連接哪些 AI？

| 你正在使用什麼 | 支援的工具或服務舉例 | 如何開始 |
| --- | --- | --- |
| 程式設計助手 | Codex、Claude Code、GitHub Copilot CLI、Cursor Agent、Kimi Code、DeepSeek Harness、Hermes、Mistral Vibe | 在「設定 → AI」掃描本機工具，選擇要連接的那一個。 |
| 桌面軟體 | WorkBuddy、Trae、ZCode | 掃描可找出安裝位置。能否建立 Bot 取決於該版本是否有可呼叫的執行環境，ZCode 的版本差異見下文。 |
| 雲端模型服務 | OpenAI、Anthropic、Google AI Studio、xAI、OpenRouter、Mistral、Groq、Cerebras | 在供應商設定中配置帳號或 API 金鑰，選擇帳號有權使用的模型。 |
| 本機模型與自架服務 | Ollama、LM Studio、其他相容於 OpenAI API 的服務 | 啟動服務並載入模型。預設本機位址可掃描，自訂位址可手動輸入。 |

供應商目錄也包含 Antigravity、Cline、Droid、Command Code、Kiro、Devin、Qwen 等工具。使用自訂工具時，可手動輸入相容的 ACP 啟動命令。[查看內建驅動程式目錄](../src/lib/built-in-instances.ts)

**掃描與驗證分兩步進行。** 掃描會顯示在這台電腦上找到的工具與服務。選取後，自動適配會送出一次實際請求，收到回覆才建立 Bot。下方案例展示其中幾種工具如何協作。

## 從安裝到第一個專案群組

1. 安裝桌面版，在 **設定 → AI → 新增 Bot → 自動適配** 掃描電腦。可指定可攜版的安裝目錄，也可手動輸入 CLI 或相容 API。
2. 選取工具，讓它實際回覆一次。驗證通過後建立 Bot，沿用該工具的帳號、模型與額度。
3. 建立專案群組，選擇成員和工作目錄。在群組裡用 **@成員名稱** 分派第一項任務。

在群組裡試試這句話，把成員名稱換成你建立的兩個 Bot。

> @開發 找出這個儲存庫的測試指令，附上檔案路徑。@複核 根據這個路徑核對指令，並指出執行前要安裝哪些相依套件。

## 在桌面上看一次完整交接

| 探索工具 · 選擇本機入口 | 團隊地圖 · 查看成員與引擎 |
| --- | --- |
| [![探索工具 · 選擇本機入口](media/tool-discovery.png)](media/tool-discovery.png) | [![團隊地圖 · 查看成員與引擎](media/team-map.png)](media/team-map.png) |
| 工單修正 · 比對新舊測試結果 | 專案知識 · 保存下次要用的驗收規則 |
| [![工單修正 · 比對新舊測試結果](media/ticket-regression.png)](media/ticket-regression.png) | [![專案知識 · 保存下次要用的驗收規則](media/knowledge.png)](media/knowledge.png) |

[查看完整實機圖解](showcase.zh-TW.md)

## 一次真實的協作

> 客服把同一份工單上傳了兩次。請修正重複紀錄，保留更新後的標題和原本的佇列順序。

1. **Codex 重現問題。** 把重複上傳寫成迴歸測試，固定合併後的標題與順序。
2. **WorkBuddy 修改實作。** 依工單 ID 合併紀錄。更新既有工單的內容，新工單排在隊尾。
3. **ZCode 補測邊界。** 檢查同批資料與歷史資料裡的重複項，並確認輸入陣列仍保留原值。

協調者將群組內交付的程式碼存檔並執行。同樣三項測試在舊實作全數失敗，修正後全數通過。 [查看修正前後的程式碼與測試](examples/ticket-import)

## 其他專案

| 任務 | 群組分工 | 可檢查的成果 |
| --- | --- | --- |
| **CI 發布檢查台** | WorkBuddy 解析狀態，ZCode 判定是否放行，Codex 寫 Markdown 摘要，DeepSeek Harness 提供五組輸入。 | [9 項可重跑的測試](examples/release-check) |
| **看板篩選與匯出** | WorkBuddy 定義 CSV 規格，Trae 實作，DeepSeek Harness 撰寫測試並交回 Trae 執行。 | [看板原始碼與 70 項測試](../projects/team-taskboard) |
| **倉庫補貨複核** | WorkBuddy 把原始訂單與補貨表交給 Codex。Codex 逐列對照，確認兩種商品各補 16 件與 13 件。 | [原始訂單與補貨表](examples/warehouse) |

## 多 AI 協作架構

<p align="center"><a href="media/team-handoff-zh-TW.svg"><img src="media/team-handoff-zh-TW.svg" width="850" alt="使用者在專案群組提出補貨需求，主助手安排 WorkBuddy 計算、Codex 複核。兩個 Bot 交接訂單與補貨表，複核結果逐級回到原專案群組。" /></a></p>

圖中以倉庫案例說明分工與回報順序。WorkBuddy 與 Codex 的交接有實機紀錄，主助手的派工與彙整依專案群組協調機制繪製。 [查看交接實錄](showcase.zh-TW.md#複核業務交付) · [原始訂單](examples/warehouse/orders.csv) · [補貨表](examples/warehouse/restock.csv)

[連線管理介面](../src/components/AiConnectionHub.tsx) · [本機探索邏輯](../server/ai-adaptation.ts) · [供應商驅動程式](../server/drivers) · [群組協作測試](../server/room-coordination.e2e.test.ts)

## 從原始碼執行

<details>
<summary>展開開發環境、執行命令與測試</summary>

需要 Node.js 24 或更新版本及 pnpm 10.33.0。

```sh
git clone https://github.com/jiangrui06/CustomBot.git
cd CustomBot
pnpm install --frozen-lockfile
```

安裝套件後，在三個終端機中各執行一條命令。保持 API 服務（8799）與開發頁面（5199）執行，再開啟桌面視窗。

```sh
pnpm dev:server
pnpm dev
pnpm dev:desktop
```

執行範例測試並建置前後端

```sh
pnpm exec vitest run server/desktop-agent-discovery.test.ts server/ai-adaptation.test.ts
node --test docs/examples/release-check/release.test.mjs docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
pnpm build
pnpm build:server
```

</details>

## 原始碼與發行

CustomBot 以 OpenMausBot 開源版為基礎。Electron 提供桌面視窗，本機服務管理 AI 工具程序與工作階段。本專案的 Windows 適配包括軟體探索、工具連線、安裝精靈及線上更新。 [上游專案](https://github.com/milind-soni/OpenMausBot)

示範錄自 Windows 0.1.5 安裝版。公開原始碼透過本機 CLI 連線 WorkBuddy；可辨識 ZCode 桌面版，呼叫模型需手動設定可用的 ACP 命令。

0.1.4 及更早版本需手動覆蓋升級一次。自 0.1.5 起支援應用程式內檢查更新。安裝程式尚未簽署，發行頁提供 SHA-256。 [所有版本與校驗資訊](https://github.com/jiangrui06/CustomBot/releases/latest)


[Apache-2.0](../LICENSE) · [第三方聲明](../NOTICE) · [原 MIT 聲明](upstream/LICENSE-CustomBot-original-MIT.txt)

## 文件與支援

[使用手冊](custombot-guide.zh-TW.md) · [查看完整實機圖解](showcase.zh-TW.md) · [版本與校驗值](https://github.com/jiangrui06/CustomBot/releases/latest) · [問題回報](https://github.com/jiangrui06/CustomBot/issues)
