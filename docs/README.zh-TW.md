<p align="center"><img src="../electron/resources/custombot.png" width="88" height="88" alt="CustomBot" /></p>
<h1 align="center">CustomBot</h1>
<p align="center"><strong>讓不同廠商的 AI 助手一起交付一個專案：一個寫程式，另一個做複核，結果回到專案群組。</strong></p>
<p align="center">分別和幾個 AI 聊天，你得自己轉述需求、來回傳檔。CustomBot 把它們接進同一個 Windows 桌面應用程式：你在群組裡給主助手一個目標，它負責分工，Bot 之間直接交接檔案和結果。</p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5"><img src="media/release-platform.svg" width="225" height="26" alt="v0.1.5 · Windows x64" /></a></p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/download/v0.1.5/CustomBot-0.1.5-setup.exe"><img src="media/download-windows-zh-TW.svg" width="260" height="56" alt="下載 Windows 版 · Windows x64 桌面安裝程式" /></a></p>
<p align="center"><a href="media/three-bot-relay.mp4">觀看三方接力實錄</a> &nbsp;·&nbsp; <a href="showcase.zh-TW.md">功能圖解</a> &nbsp;·&nbsp; <a href="https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5">版本說明</a></p>
<p align="center"><a href="verification/custombot-phase-5-2026-12-27.zh-TW.md">下載版為 0.1.5。0.1.6 是目前原始碼版本。查看版本差異和升級驗證</a></p>
<p align="center"><a href="../README.md">简体中文</a> · 繁體中文 · <a href="README.en.md">English</a></p>

## 看看三個 AI 如何交付可執行的程式碼

這次要做的是一個工單狀態統計函式。Codex 寫驗收案例，WorkBuddy 實作，ZCode 撰寫邊界測試。最後你在原群組拿到三個檔案，以及主助手複測的結果：8 項通過、0 項失敗。

[![主助手指派 Codex，WorkBuddy 接手樣例，ZCode 撰寫測試，主助手回到原群組交付](media/three-bot-relay.webp)](media/three-bot-relay.mp4)

- **00:07 主助手 → Codex。** Codex 將「每張工單只計最後一次狀態」寫成 7 個驗收案例，把 `cases.json` 傳給 WorkBuddy。
- **00:24 WorkBuddy → ZCode。** WorkBuddy 實作 `summarizeTickets`，驗證 7 個案例，再把實作與案例打包成 ZIP 傳給 ZCode。
- **00:39 ZCode → WorkBuddy。** ZCode 的原生確認中斷了第一次驗收。錄製過程中調整了交付方式，由 ZCode 在回覆裡撰寫邊界測試，WorkBuddy 儲存並執行。
- **00:57 主助手 → 原群組。** 結果沿指派順序逐層回傳。主助手在同一目錄重新執行測試，並在原群組列出檔案與結果（8 項通過）。

[67 秒精華](media/three-bot-relay.mp4) · [原群組連續錄影](media/three-bot-room.mp4) · [7 個案例](examples/ticket-status/cases.json) · [實作](examples/ticket-status/tickets.mjs) · [ZCode 撰寫的測試](examples/ticket-status/tickets.test.mjs) · [先前的雙 Bot 實錄](media/chief-handoff.mp4)

本次以 E 槽隔離工作區錄製。ZCode 使用本機帳戶的 GLM-5.3-Flash；示範連線使用 low 推理層級，並將單次回覆的等待上限從 180 秒調至 600 秒。原群組隨後確認由 WorkBuddy 執行 ZCode 撰寫的測試。

## Bot 之間如何交接？

使用者可以一直用自然語言提需求。派工時，主助手將接收者、本次任務、所需檔案與驗收條件分別填入工具欄位。下一位取得這一步所需的上下文，結果沿原指派路徑回傳。

<details>
<summary>展開派工與回覆範例</summary>

`coordinate_bots`

```json
{
  "bot_ids": ["複核"],
  "message": "使用附件重新執行工單統計測試。",
  "files": ["E:/demo/cases.json", "E:/demo/tickets.mjs", "E:/demo/tickets.test.mjs"],
  "done_when": "執行測試，以 JSON 回傳 passed、failed 和 failing_cases。"
}
```

Bot 之間預設以 `result`（結果）、`files`（檔案）、`checks`（檢查）、`gaps`（待核實項目）整理交付回覆。測試任務也可以指定自己的欄位。以下是格式範例，實際數字應與測試紀錄核對。

```json
{"passed": 8, "failed": 0, "failing_cases": []}
```

接收方取得附件副本。寫清必要限制，把長篇資料放進附件，可避免每一棒都重述原始對話。

</details>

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

<p align="center"><a href="media/team-handoff-zh-TW.svg"><img src="media/team-handoff-zh-TW.svg" width="960" alt="主助手從專案群組接收目標，向選定的 Bot 指派任務。不同供應商的 Bot 可交接任務、檔案與中間產出，並使用各自設定的引擎和工具。結果沿指派鏈回到主助手，再由主助手彙整至原群組。" /></a></p>

Bot 可以繼續指派任務，也可以直接回報。每次交接都保留接收方自己的引擎與工具設定。 [查看群組協調測試](../server/room-coordination.e2e.test.ts) · [查看檔案交接測試](../server/handoff-files.e2e.test.ts)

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
