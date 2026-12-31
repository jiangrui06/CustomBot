<p align="center"><a href="../README.md">简体中文</a> &nbsp;·&nbsp; <strong>繁體中文</strong> &nbsp;·&nbsp; <a href="README.en.md">English</a></p>
<p align="center"><img src="media/custombot-team.png" width="100%" alt="四位彩色助手聚在一起，拿著清單、鉛筆、電腦與紙飛機協作" /></p>
<h1 align="center"><img src="../public/app-icon-192.png" width="36" height="36" alt="" /> CustomBot</h1>
<p align="center"><strong>把你的 AI 助手邀進同一個專案群組。</strong><br />請 Codex 寫提案，Claude Code 找漏洞。<br />討論、分工和檔案都留在群組裡。</p>
<p align="center"><a href="https://github.com/jiangrui06/CustomBot/releases/download/v0.1.6/CustomBot-0.1.6-setup.exe"><img src="media/download-windows-zh-TW.svg" width="260" height="56" alt="下載 Windows 版 · Windows x64 v0.1.6" /></a></p>
<p align="center"><a href="showcase.zh-TW.md">47 秒示範</a> &nbsp;·&nbsp; <a href="custombot-guide.zh-TW.md">使用手冊</a> &nbsp;·&nbsp; <a href="release-0.1.6.zh-TW.md">升級與驗證</a></p>

<p align="center">
  <a href="showcase.zh-TW.md">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="media/group-topic.png" />
      <img src="media/group-workspace-preview.webp" width="100%" alt="城市漫遊設計組的四位助手在群組中分工、查看話題、引用追問並核對行程表" />
    </picture>
  </a>
</p>
<p align="center"><a href="https://cdn.jsdelivr.net/gh/jiangrui06/CustomBot@a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4">播放 47 秒影片</a> &nbsp;·&nbsp; <a href="https://raw.githubusercontent.com/jiangrui06/CustomBot/a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4">下載 MP4（1.3 MB）</a></p>
<p align="center"><em>Windows x64 · 0.1.6 實錄，使用簡體中文介面、範例資料和預設回覆。</em></p>

## 多助手群聊怎麼用？

假設你在做旅行助手，首頁先放地圖還是路線？主助手提議先放「今日路線」。點開這則訊息下的 **4 則回覆**，就能看到兩位助手的不同考量。Codex 建議首屏保留站點、抵達時間和步行距離。WorkBuddy 補充，行程已儲存在本機，離線也能查時間。

- **換個人回答**　一般訊息由專案負責人回覆。點「在群組追問」，保留原文，再 `@ZCode` 問「手機螢幕很窄時，哪一項會被擠掉？」送出前可以編輯，送出後全群都看得到。
- **請主助手分工**　邀請主助手加入群組，告訴它需要交付什麼。開啟「群組詳情 → 交接」，核對指派給每位助手的任務與回覆。
- **確認成果**　在「檔案」開啟行程表，檢查時間能否銜接。每次規劃都要遵守的規則，可以寫進專案公告。

## 補 25 件還是 29 件？

請兩位助手算筆帳。只要在群組傳兩則訊息就能試，不必上傳自己的檔案。

1. 在 **設定 → AI** 連接已登入的工具、模型 API 或本機模型。雲端請求可能消耗額度，請留意傳給服務商的內容。
2. 用側欄 **＋** 建立「統計」與「複核」兩位助手，分別私聊確認能收到回覆。選擇 **＋ → 建立專案**，加入兩位成員，指定負責人。工作目錄可以留空。
3. 在群組裡點名「統計」。等它回答後，引用該則回覆，再點名「複核」。如果使用現有助手，請換成它們在群組裡的名字。

**第一則 · 算出缺口**

> @統計 三種商品的需求量和庫存分別是 A 48/32、B 27/31、C 35/22。請列出每種商品的需求、庫存、補貨量和合計。

**第二則 · 請另一位檢查算法**

> @複核 有人用總需求減去總庫存，算出只要補 25 件。三種商品無法互相替代。請逐列核算，告訴我哪種算法正確，差在哪裡。

<details>
<summary>展開核對答案和原始表格</summary>

**應該補 29 件。** A 缺 16 件，C 缺 13 件。B 多出的 4 件無法補足另外兩種商品的缺口。直接用總需求 110 減去總庫存 85，會少買 4 件。

[原始訂單](examples/warehouse/orders.csv) · [逐列補貨表](examples/warehouse/restock.csv)

</details>

## 還可以一起做什麼？

**修正工單匯入**　同一張工單匯入兩次，能否只保留一筆、更新標題，又不打亂原來的順序？[比對修正前後的實作與三項測試](examples/ticket-import)。

**把看板匯出為 CSV**　WorkBuddy 定格式，Trae 實作，DeepSeek Harness 寫測試，再交給 Trae 執行。[看板原始碼與 70 項測試](../projects/team-taskboard)

<details>
<summary>查看更多專案、分工與測試紀錄</summary>

| 任務 | 群組分工 | 可檢查的成果 |
| --- | --- | --- |
| **工單統計** | 依工單編號去重，只統計最後一次更新的狀態。 | [案例、實作與測試](examples/ticket-status) |
| **CI 發布檢查台** | WorkBuddy 解析狀態，ZCode 判定是否放行，Codex 寫 Markdown 摘要，DeepSeek Harness 提供五組輸入。 | [9 項可重跑的測試](examples/release-check) |
| **倉庫補貨複核** | WorkBuddy 把原始訂單與補貨表交給 Codex。Codex 逐列對照，確認兩種商品各補 16 件與 13 件。 | [原始訂單與補貨表](examples/warehouse) |

</details>

## 連接與開發

首次連接請看[設定指南](custombot-guide.zh-TW.md)。0.1.5 使用者可在應用程式內檢查更新。安裝程式尚未簽署，請依[升級說明](release-0.1.6.zh-TW.md)核對 SHA-256。

<details>
<summary>連接 Codex、Claude Code、WorkBuddy、模型 API 和本機服務</summary>

| 你正在使用什麼 | 支援的工具或服務舉例 | 如何開始 |
| --- | --- | --- |
| 程式設計助手 | Codex、Claude Code、GitHub Copilot CLI、Cursor Agent、Kimi Code、DeepSeek Harness、Hermes、Mistral Vibe | 在「設定 → AI」掃描本機工具，選擇要連接的那一個。 |
| 桌面軟體 | WorkBuddy、Trae、ZCode | 掃描可找出安裝位置。能否建立 Bot 取決於該版本是否有可呼叫的執行環境，ZCode 的版本差異見下文。 |
| 雲端模型服務 | OpenAI、Anthropic、Google AI Studio、xAI、OpenRouter、Mistral、Groq、Cerebras | 在供應商設定中配置帳號或 API 金鑰，選擇帳號有權使用的模型。 |
| 本機模型與自架服務 | Ollama、LM Studio、其他相容於 OpenAI API 的服務 | 啟動服務並載入模型。預設本機位址可掃描，自訂位址可手動輸入。 |

供應商目錄也包含 Antigravity、Cline、Droid、Command Code、Kiro、Devin、Qwen 等工具。使用自訂工具時，可手動輸入相容的 ACP 啟動命令。[查看內建驅動程式目錄](../src/lib/built-in-instances.ts)

目前的原始碼可使用本機 WorkBuddy CLI，並對含必要執行檔的 ZCode 版本提供實驗性支援。若自動適配無法使用，可以手動指定相容的 ACP 命令。Trae 個人版的連線也仍在實驗階段。

掃描只代表找到了工具。能否使用還取決於版本、登入狀態、模型權限與額度。使用雲端模型或外部 MCP 服務時，請先確認可以傳送哪些專案資料。

</details>

<details>
<summary>主助手如何派工和收回成果</summary>

使用者可以一直用自然語言提需求。派工時，主助手將接收者、本次任務、所需檔案與驗收條件分別填入工具欄位。下一位取得這一步所需的上下文，結果沿原指派路徑回傳。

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

[連線管理介面](../src/components/AiConnectionHub.tsx) · [本機探索邏輯](../server/ai-adaptation.ts) · [供應商驅動程式](../server/drivers)

[群聊設計說明](group-workspace.zh-TW.md)

</details>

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

## 專案來源

CustomBot 以 OpenMausBot 開源版為基礎。Electron 提供桌面視窗，本機服務管理 AI 工具程序與工作階段。本專案的 Windows 適配包括軟體探索、工具連線、安裝精靈及線上更新。 [上游專案](https://github.com/milind-soni/OpenMausBot)

[Apache-2.0](../LICENSE) · [第三方聲明](../NOTICE) · [原 MIT 聲明](upstream/LICENSE-CustomBot-original-MIT.txt)

[使用手冊](custombot-guide.zh-TW.md) · [新版圖解](showcase.zh-TW.md) · [版本校驗](https://github.com/jiangrui06/CustomBot/releases/latest) · [回報問題](https://github.com/jiangrui06/CustomBot/issues)
