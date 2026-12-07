# 離線任務看板 · 測試報告（最終）

- 專案：`D:/CustomBot/projects/team-taskboard`
- 測試執行人：DeepSeek 測試
- 報告日期：2026-11-26
- 被測版本：Trae 階段一交付的 8 個檔案
- 測試程式：`domain.test.mjs`（Node 內建 `node:test`，34 項測試）

## 一、最終結論

**通過。** 未發現阻礙交付的功能缺陷。

- 領域單元測試：**34 / 34 通過，0 失敗，退出碼 0**（Trae 於 22:04:55 以 Node v22.23.2 執行；原始 TAP 日誌 `artifacts/node-test.log` 已由 DeepSeek 逐項核對）。
- UI 核心流程：**通過**。新增、編輯、刪除、三欄流轉、搜尋、優先級篩選、統計、重新整理持久化、JSON 匯入失敗不覆蓋、合法匯入替換、匯出內容、375px 窄視窗均已實測。
- 本機服務：**通過**。`/`、`/app.mjs`、`/domain.mjs` 回應 200；缺失檔案 404；編碼路徑穿越 403；空位元組 400。POST 405 與 MIME 由 Trae 驗證，本次未獨立重現。
- 測試檔案被 Trae 修改過 1 行測試資料，已複核並接受，詳見 3.1。

## 二、執行環境與方式

- 平台：Windows，DSH workspace-write 沙箱。
- 限制：DeepSeek 的 `pwsh` 在命令啟動前報 `windows-acl workspace grant failed: Win32Error 5`，`The command did not run`。未改 ACL、未關閉沙箱。
- 單元測試由 Trae 對目前檔案執行，原始 TAP 日誌 `artifacts/node-test.log`：`tests 34 / pass 34 / fail 0`，耗時 143.1149ms，退出碼 0。
- UI 驗收方式：瀏覽器安全策略把 Trae 啟動的 `127.0.0.1:4179` 視為「非本機器人啟動的服務」並攔截，因此改用**真實 `index.html` + 真實 `app.mjs`/`domain.mjs`** 在本機檔案頁注入執行；除模組載入方式外未改任何業務程式碼。服務端另以獨立 HTTP 請求複核。
- 此限制只影響「透過 4179 頁面互動」的路徑；UI 程式本身執行的是同一份原始碼。

## 三、執行結果

### 3.1 單元測試與測試檔案複核

| 項目 | 結果 |
| --- | --- |
| 測試數 | 34 |
| 通過 / 失敗 | 34 / 0 |
| 退出碼 | 0 |
| 耗時 | 143.1149ms |
| 執行者 | Trae（DeepSeek 環境被 ACL 阻擋） |
| Node | v22.23.2 |
| 原始日誌 | `artifacts/node-test.log`（6403 位元組，214 行） |

> **版本核對（22:04 完成）**：使用者獨立重跑曾得到 33/34，失敗點為 `query: 'login'` 期望 `[a,d]`、實際 `[d]`，與修正前的測試資料完全一致（當時 a 只有中文）。目前磁碟第 197 行 a 的描述為「登录页 login 错误提示」，含字面量 login。Trae 已於 22:04:55 以 Node v22.23.2 對目前檔案重跑，原始 TAP 日誌落盤為 `artifacts/node-test.log`（6403 位元組、214 行）：第 16 項為 `ok`，末尾 `# tests 34 / # pass 34 / # fail 0`，耗時 143.1149ms，退出碼 0。DeepSeek 已核對日誌，確認 33/34 來自修正前版本，目前檔案為 34/34。

Trae 修改了 1 行測試資料：任務 a 的描述由 `登錄頁錯誤提示` 改為 `登錄頁 login 錯誤提示`。原因：原斷言要求 `query: 'login'` 同時命中 a 和 d，但 a 當時只有中文「登錄」，本身自相矛盾。複核結論：只改測試資料，不放寬斷言；a 仍由描述命中、d 仍由標題 `LOGIN` 命中，大小寫不敏感的原意保留。**接受該修改。**

### 3.2 UI 驗收（實測值）

| 場景 | 操作 | 實測結果 |
| --- | --- | --- |
| 新增 | 依序建立高/中/低優先級 3 條任務 | 三欄各 1 條，統計 3 / 1 / 1 / 1，完成率 33% |
| 編輯 | 改標題並調整優先級 | 卡片即時更新，統計不變，toast「任務已更新」 |
| 狀態流轉 | 待辦 → 進行中 → 已完成 | 欄計數 1/1/1 → 0/2/1 → 0/1/2，完成率 33% → 67% |
| 刪除 | 刪除 1 條進行中任務 | 剩 2 條，完成率 100%，toast「已刪除…」；無確認框（已約定） |
| 搜尋 | `login` / `LOGIN` | 僅命中描述含 login 的任務；大小寫不敏感 |
| 優先級篩選 | 高 / 中 | 高優先級 0 條；中優先級 2 條 |
| 空標題 | 輸入純空白後提交 | 彈窗保留，提示「任務的標題不能為空」 |
| 持久化 | 重新整理頁面後重新載入應用 | 已匯入的 1 條任務自動恢復，統計 1 / 0 / 1 / 0，完成率 0% |
| 非法 JSON 匯入 | 上傳損壞 JSON | 提示「匯入內容不是合法的 JSON」，舊 2 條資料與 UI 均未變化 |
| 重複 id 匯入 | 上傳兩條同 id 任務 | 提示「第 2 條任務的 id 與前面的任務重複：dup-1」，舊資料未變 |
| 合法匯入 | 上傳 1 條合法任務 | 整體替換為 1 條進行中任務，統計與欄位同步更新 |
| 匯出 | 點擊匯出並擷取 Blob | 508 位元組、2 條任務、7 個欄位、格式化 JSON，內容可解析 |
| 導覽檢視 | 點擊「進行中」 | `is-active` 與 `aria-current="page"` 正確，列表僅該狀態任務 |
| 375px 窄視窗 | 375×812 iframe 截圖 | 側欄改為頂部堆疊、導覽橫向捲動、統計兩欄、新建按鈕通欄、看板單欄 |

### 3.3 服務端驗收（獨立 HTTP 請求）

| 請求 | 結果 |
| --- | --- |
| `GET /` | 200，回傳看板 HTML |
| `GET /app.mjs` | 200，回傳完整模組原始碼 |
| `GET /domain.mjs` | 200，回傳完整模組原始碼 |
| `GET /no-such-file.txt` | 404 |
| `GET /..%2f..%2fWindows%2fwin.ini` | 403，未洩漏根目錄外檔案 |
| `GET /%00` | 400 |
| `POST` | 405（Trae 驗證，本次未獨立重現） |
| MIME | HTML/CSS/JS 正確（Trae 驗證，本次未獨立重現） |

## 四、測試覆蓋矩陣

| 介面 | 測試數 | 覆蓋內容 |
| --- | --- | --- |
| `createTask` | 8 | 預設值、UUID、ISO 時間、忽略輸入 id/時間、trim、空標題、100/101 字、emoji 碼點、非法型別與列舉、描述可選 |
| `updateTask` | 5 | 只更新 patch、不改入參、id/createdAt 恆定、updatedAt 更新、忽略越權欄位、非法 patch、空 patch |
| `filterTasks` | 6 | 空篩選、`''`/`all`/`null`/`undefined`、標題+描述、大小寫、狀態/優先級組合、非法列舉 |
| `getStats` | 4 | 空陣列、三欄計數、整數完成率 0–100、非法參數 |
| `parseImport` | 7 | 合法陣列、損壞 JSON、非陣列、欄位缺失/型別錯誤、重複 id、非物件項目、整體失敗、空陣列、物件輸入 |
| `serializeTasks` | 2 | 格式化 JSON、匯出再匯入、描述缺省、非陣列報錯 |
| 常數/錯誤型別 | 1 | STATUSES、PRIORITIES、ValidationError |

## 五、未驗證項與限制

1. `node --test` 由 Trae 執行，DeepSeek 因 ACL 未能本機重跑；但已核對 `artifacts/node-test.log` 原始 TAP 輸出（非摘要），確認 34/34、第 16 項 ok。
2. POST 405 與回應標頭 MIME 未由 DeepSeek 獨立複核。
3. UI 在 `file://` 下以真實原始碼執行，未經由 4179 的瀏覽器互動；服務端與頁面分別驗證。
4. 560px 以下彈窗「狀態/優先級」單欄版面僅做 CSS 靜態確認，未在真實裝置截圖。
5. 鍵盤 Tab 順序、焦點陷阱、螢幕閱讀器未系統測試。
6. 僅測 Chromium，未測 Firefox/Safari/行動裝置真機。
7. 多分頁並行寫入、localStorage 配額耗盡未測。

以上限制不改變「核心功能通過」的結論，但不能據此宣稱全平台、全輸入法、全瀏覽器驗收完成。

## 六、重現命令

```powershell
cd D:/CustomBot/projects/team-taskboard
node --test domain.test.mjs
node --check domain.mjs
node --check app.mjs
node --check server.mjs
node server.mjs
```

建議後續由 Trae 或具備正常 shell 權限的環境重跑一次，並將原始輸出保存為建置證據。
