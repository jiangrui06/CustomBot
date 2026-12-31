<p align="center"><a href="../README.md">简体中文</a> &nbsp;·&nbsp; <strong>繁體中文</strong> &nbsp;·&nbsp; <a href="README.en.md">English</a></p>
<p align="center"><img src="media/custombot-team.png" width="100%" alt="四位彩色助手聚在一起，拿著清單、鉛筆、電腦與紙飛機協作" /></p>
<h1 align="center"><img src="../public/app-icon-192.png" width="36" height="36" alt="" /> CustomBot</h1>
<p align="center"><strong>把不同 AI 加進同一個專案群組，一起完成工作。</strong></p>
<p align="center">CustomBot 是一款 Windows 多助手群聊應用程式。讓一位助手整理檔案，另一位核對細節，主助手把成果帶回原群組。你可以隨時點名追問，省去在多個對話視窗間轉述需求、傳遞檔案的工夫。</p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/download/v0.1.5/CustomBot-0.1.5-setup.exe"><img src="media/download-windows-zh-TW.svg" width="260" height="56" alt="下載 Windows 版 · Windows x64 v0.1.5" /></a></p>
<p align="center"><a href="media/three-bot-relay.mp4">67 秒實錄</a> &nbsp;·&nbsp; <a href="showcase.zh-TW.md">新版圖解</a> &nbsp;·&nbsp; <a href="custombot-guide.zh-TW.md">使用手冊</a> &nbsp;·&nbsp; <a href="https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.5">版本校驗</a></p>

> **Windows x64 下載版為 0.1.5**。新版群聊介面與圖示目前僅在 **0.1.6 原始碼**中提供。 [版本比較](verification/custombot-phase-5-2026-12-27.zh-TW.md)

## 在群組裡掌握分工、進度和成果

假設你正在做一款週末旅行助手。首頁該放路線還是地圖？把討論留在同一則訊息下，等路線定案，再請另一位助手核對行程表。

[![城市漫遊設計組的群聊，左側切換專案，右側顯示同一項決定下的四則回覆](media/group-topic.png)](showcase.zh-TW.md)

*0.1.6 原始碼預覽 · 隔離環境的範例對話，回覆由測試引擎產生。*

| 想做的事 | 在群組裡怎麼做 |
| --- | --- |
| 讓指定助手接手 | 輸入 `@成員名稱`，寫明要交付的內容。沒有點名時，一般訊息預設由專案負責人回覆。 |
| 追問某項決定 | 在原訊息上發起話題，點回覆數查看前後文。選「在群組追問」會引用原訊息，回覆仍會送到群組。 |
| 查檔案和進度 | 開啟「群組詳情」，從「檔案」「交接」「成員」查看附件、指派與回覆、分工和私聊入口。 |
| 下次沿用同一套標準 | 把長期約定寫進專案公告，把資料放進「知識與記憶」，依專案或助手分配。 |

## 建立群組，試一次交接

1. 在 **設定 → AI** 連接現有工具或模型服務。使用自動適配時，先掃描，再選取工具驗證回覆。
2. 建立兩位助手，分別取名「規劃」和「複核」。選 **＋ → 建立專案**，加入兩位成員，指定負責人。需要讀寫檔案時再選工作目錄。
3. 先送出第一則訊息，收到檔案再送第二則。後一項工作需要前一項的成果時，分兩次點名更清楚。

> **你 → @規劃**　週六 10 點從湖邊出發，途經碼頭和公園，16 點前返回。請做一張行程表。列出每站抵達、停留與步行時間，留 1 小時午餐。請把 CSV 傳到群組。

> **你 → @複核**　請逐列檢查剛才的 CSV。找出時間重疊、漏算步行或超過 16 點的地方，標明列號與修改建議。

也可以把主助手加入專案群組，直接請它安排分工並彙整。驗收時開啟附件，對照時間與計算過程檢查結果。

## 67 秒實錄，三位助手接力寫出工單統計函式

這段錄影來自 **Windows 0.1.5**。同一張工單可能多次更新，統計時只算最後一次狀態。Codex 寫案例，WorkBuddy 實作，ZCode 補邊界測試。主助手重跑後將三個檔案和結果傳回原群組，8 項通過。

[![主助手指派 Codex，WorkBuddy 接手樣例，ZCode 撰寫測試，主助手回到原群組交付](media/three-bot-relay.webp)](media/three-bot-relay.mp4)

[67 秒精華](media/three-bot-relay.mp4) · [原群組連續錄影](media/three-bot-room.mp4) · [7 個案例](examples/ticket-status/cases.json) · [實作](examples/ticket-status/tickets.mjs) · [ZCode 撰寫的測試](examples/ticket-status/tickets.test.mjs) · [先前的雙 Bot 實錄](media/chief-handoff.mp4)

<details>
<summary>展開時間點與錄製條件</summary>

- **00:07 主助手 → Codex。** Codex 將「每張工單只計最後一次狀態」寫成 7 個驗收案例，把 `cases.json` 傳給 WorkBuddy。
- **00:24 WorkBuddy → ZCode。** WorkBuddy 實作 `summarizeTickets`，驗證 7 個案例，再把實作與案例打包成 ZIP 傳給 ZCode。
- **00:39 ZCode → WorkBuddy。** ZCode 的原生確認中斷了第一次驗收。錄製過程中調整了交付方式，由 ZCode 在回覆裡撰寫邊界測試，WorkBuddy 儲存並執行。
- **00:57 主助手 → 原群組。** 結果沿指派順序逐層回傳。主助手在同一目錄重新執行測試，並在原群組列出檔案與結果（8 項通過）。

錄製使用隔離工作區。ZCode 透過本機帳號使用 GLM-5.3-Flash，推理層級為 low，單次回覆逾時從 180 秒調到 600 秒。

</details>

## 可以自行核對的專案

工單去重修正的三項測試在舊實作上全部失敗，在新實作上全部通過。[比較實作與測試](examples/ticket-import)

| 任務 | 群組分工 | 可檢查的成果 |
| --- | --- | --- |
| **CI 發布檢查台** | WorkBuddy 解析狀態，ZCode 判定是否放行，Codex 寫 Markdown 摘要，DeepSeek Harness 提供五組輸入。 | [9 項可重跑的測試](examples/release-check) |
| **看板篩選與匯出** | WorkBuddy 定義 CSV 規格，Trae 實作，DeepSeek Harness 撰寫測試並交回 Trae 執行。 | [看板原始碼與 70 項測試](../projects/team-taskboard) |
| **倉庫補貨複核** | WorkBuddy 把原始訂單與補貨表交給 Codex。Codex 逐列對照，確認兩種商品各補 16 件與 13 件。 | [原始訂單與補貨表](examples/warehouse) |

## 可連接的工具與模型

| 你正在使用什麼 | 支援的工具或服務舉例 | 如何開始 |
| --- | --- | --- |
| 程式設計助手 | Codex、Claude Code、GitHub Copilot CLI、Cursor Agent、Kimi Code、DeepSeek Harness、Hermes、Mistral Vibe | 在「設定 → AI」掃描本機工具，選擇要連接的那一個。 |
| 桌面軟體 | WorkBuddy、Trae、ZCode | 掃描可找出安裝位置。能否建立 Bot 取決於該版本是否有可呼叫的執行環境，ZCode 的版本差異見下文。 |
| 雲端模型服務 | OpenAI、Anthropic、Google AI Studio、xAI、OpenRouter、Mistral、Groq、Cerebras | 在供應商設定中配置帳號或 API 金鑰，選擇帳號有權使用的模型。 |
| 本機模型與自架服務 | Ollama、LM Studio、其他相容於 OpenAI API 的服務 | 啟動服務並載入模型。預設本機位址可掃描，自訂位址可手動輸入。 |

供應商目錄也包含 Antigravity、Cline、Droid、Command Code、Kiro、Devin、Qwen 等工具。使用自訂工具時，可手動輸入相容的 ACP 啟動命令。[查看內建驅動程式目錄](../src/lib/built-in-instances.ts)

目前的原始碼可使用本機 WorkBuddy CLI，並對含必要執行檔的 ZCode 版本提供實驗性支援。若自動適配無法使用，可以手動指定相容的 ACP 命令。Trae 個人版的連線也仍在實驗階段。

掃描只代表找到了工具。能否使用還取決於版本、登入狀態、模型權限與額度。使用雲端模型或外部 MCP 服務時，請先確認可以傳送哪些專案資料。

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

<details>
<summary>多 AI 協作架構</summary>

<p align="center"><a href="media/team-handoff-zh-TW.svg"><img src="media/team-handoff-zh-TW.svg" width="960" alt="主助手從專案群組接收目標，向選定的 Bot 指派任務。不同供應商的 Bot 可交接任務、檔案與中間產出，並使用各自設定的引擎和工具。結果沿指派鏈回到主助手，再由主助手彙整至原群組。" /></a></p>

Bot 可以繼續指派任務，也可以直接回報。每次交接都保留接收方自己的引擎與工具設定。 [查看群組協調測試](../server/room-coordination.e2e.test.ts) · [查看檔案交接測試](../server/handoff-files.e2e.test.ts)

[連線管理介面](../src/components/AiConnectionHub.tsx) · [本機探索邏輯](../server/ai-adaptation.ts) · [供應商驅動程式](../server/drivers) · [群組協作測試](../server/room-coordination.e2e.test.ts)


[群聊設計說明](group-workspace.zh-TW.md)

</details>

## 從原始碼執行新版介面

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
node --test docs/examples/ticket-status/tickets.test.mjs docs/examples/release-check/release.test.mjs docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
pnpm build
pnpm build:server
```

</details>

## 下載、更新與專案來源

0.1.5 起可在應用程式內檢查更新。0.1.4 及更早版本請先從系統匣結束程式，沿用原安裝範圍和目錄手動升級一次。公開安裝程式尚未簽署，下載後請核對發行頁的 SHA-256。

CustomBot 以 OpenMausBot 開源版為基礎。Electron 提供桌面視窗，本機服務管理 AI 工具程序與工作階段。本專案的 Windows 適配包括軟體探索、工具連線、安裝精靈及線上更新。 [上游專案](https://github.com/milind-soni/OpenMausBot)

[Apache-2.0](../LICENSE) · [第三方聲明](../NOTICE) · [原 MIT 聲明](upstream/LICENSE-CustomBot-original-MIT.txt)

[使用手冊](custombot-guide.zh-TW.md) · [新版圖解](showcase.zh-TW.md) · [版本校驗](https://github.com/jiangrui06/CustomBot/releases/latest) · [回報問題](https://github.com/jiangrui06/CustomBot/issues)
