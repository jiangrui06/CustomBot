# 重用決策（2026-11-26）

基線為本機 OpenMausBot 868a474、OSS 0.1.178、Apache-2.0。保留 LICENSE/NOTICE；不匯入 enterprise 或上游未提交修改。固定基線，升級須重跑回歸。

直接重用主助手、coordinator、coordinate_bots、群聊會話及停止恢復；參考 OpenAI Agents SDK manager 模式及 Claude Agent Teams，不額外引入調度框架。重用 CLI 驅動、模型來源登錄、事件協定與權限橋。

知識庫以既有 SQLite FTS5/BM25、中文索引輔助模組加上資料庫、文件及綁定表實作；初版文字流程不需要向量資料庫或 embedding 服務。檢索範圍不等於完整存取下的檔案隔離。

擴展 TurnResources，以正規化目錄鍵將整個回合排隊；不同目錄獨立。父子目錄、外部程序及遠端機器不在此互斥保證內。

重用 React、Tailwind、助手草稿/設定/聊天元件及 Layer；新增簡單側欄與原生 dialog，進階能力逐步展開。直接建立按鈕是與上游聊天優先設計的明確差異。

資料放獨立 .custombot 目錄，不自動遷移，停用上游更新與遙測；保留 Electron 與原生打包依賴。其他平台未驗收。

研究階段參考官方設計，僅採模式而未複製框架程式碼：[Agents SDK](https://openai.github.io/openai-agents-js/guides/agents/)、[Claude Agent Teams](https://code.claude.com/docs/en/agent-teams)、[LangGraph persistence](https://docs.langchain.com/oss/javascript/langgraph/persistence)、[漸進披露](https://www.nngroup.com/articles/progressive-disclosure/)、[W3C 對話框](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)。

驗證區分元件/狀態測試、隔離服務整合、真實 Codex、瀏覽器流程及 Windows Electron 驗收，見驗收記錄。
