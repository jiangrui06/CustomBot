# Offline Task Board · Test Report (Final)

- Project: `D:/CustomBot/projects/team-taskboard`
- Tester: DeepSeek 测试
- Report date: 2026-11-26
- Build under test: the eight files delivered by Trae in Phase 1
- Test code: `domain.test.mjs` (Node built-in `node:test`, 34 tests)

## 1. Final verdict

**Pass.** No blocking functional defect was found.

- Domain unit tests: **34 / 34 passed, 0 failed, exit code 0** (run by Trae at 22:04:55 with Node v22.23.2; the raw TAP log `artifacts/node-test.log` was checked item by item by DeepSeek).
- Core UI flows: **pass**. Create, edit, delete, three-column transitions, search, priority filter, statistics, reload persistence, failed import leaving data intact, valid import replacement, exported content, and the 375px narrow layout were all exercised.
- Local server: **pass**. `/`, `/app.mjs`, and `/domain.mjs` return 200; a missing file returns 404; an encoded traversal returns 403; a null byte returns 400. POST 405 and MIME types were verified by Trae but not independently reproduced here.
- Trae changed one line of test fixture data; it was reviewed and accepted (Section 3.1).

## 2. Environment and method

- Platform: Windows, DSH workspace-write sandbox.
- Limitation: DeepSeek's `pwsh` fails before launch with `windows-acl workspace grant failed: Win32Error 5` and `The command did not run`. No ACL change and no sandbox disablement were performed.
- Unit tests were run by Trae against the current file; the raw TAP log `artifacts/node-test.log` records `tests 34 / pass 34 / fail 0`, 143.1149ms, exit code 0.
- UI acceptance method: the browser security policy treats the `127.0.0.1:4179` service started by Trae as "a service on this computer that no bot started" and blocks it. The UI was therefore exercised by loading the **real `index.html` plus the real `app.mjs`/`domain.mjs`** on a local file page. Apart from how modules are loaded, no production code was changed. The server was checked separately with direct HTTP requests.
- This limitation affects only the "interact through the 4179 page" path; the UI code under test is the same source.

## 3. Results

### 3.1 Unit tests and test-file review

| Item | Result |
| --- | --- |
| Tests | 34 |
| Passed / failed | 34 / 0 |
| Exit code | 0 |
| Duration | 143.1149ms |
| Executed by | Trae (DeepSeek blocked by ACL) |
| Node | v22.23.2 |
| Raw log | `artifacts/node-test.log` (6,403 bytes, 214 lines) |

> **Version check (completed 22:04)**: An independent rerun by the user returned 33/34, failing at `query: 'login'` (expected `[a,d]`, got `[d]`), which exactly matches the pre-fix fixture where a was Chinese-only. On disk, line 197 now has a's description as `登录页 login 错误提示`, including the literal `login`. Trae reran the current file at 22:04:55 with Node v22.23.2 and saved the raw TAP log to `artifacts/node-test.log` (6,403 bytes, 214 lines): test 16 is `ok`, ending with `# tests 34 / # pass 34 / # fail 0`, duration 143.1149ms, exit code 0. DeepSeek checked the log and confirmed the 33/34 came from the pre-fix version; the current file is 34/34.

Trae changed one line of fixture data: task a's description went from `登录页错误提示` to `登录页 login 错误提示`. Reason: the test expected `query: 'login'` to match both a and d, but a contained only the Chinese word "登录", so the original fixture contradicted its own assertion. Review: only test data changed, no assertion was weakened; a is still matched through its description and d through its `LOGIN` title, so the case-insensitivity intent is preserved. **The change is accepted.**

### 3.2 UI acceptance (observed values)

| Scenario | Action | Observed result |
| --- | --- | --- |
| Create | Created three tasks with high/medium/low priority | One per column; stats 3 / 1 / 1 / 1; completion 33% |
| Edit | Changed title and priority | Card updated immediately; stats unchanged; toast "任务已更新" |
| Transitions | Todo → Doing → Done | Column counts 1/1/1 → 0/2/1 → 0/1/2; completion 33% → 67% |
| Delete | Deleted one Doing task | Two remained; completion 100%; toast "已删除…"; no confirm dialog (as agreed) |
| Search | `login` / `LOGIN` | Only the task whose description contains login; case-insensitive |
| Priority filter | High / Medium | High returned 0; Medium returned 2 |
| Empty title | Submitted whitespace only | Dialog stayed open with "任务的标题不能为空" |
| Persistence | Reloaded the page and re-loaded the app | The one imported task was restored; stats 1 / 0 / 1 / 0; completion 0% |
| Invalid JSON import | Uploaded broken JSON | Toast "导入内容不是合法的 JSON"; old two tasks and UI unchanged |
| Duplicate-id import | Uploaded two tasks with the same id | Toast "第 2 条任务的 id 与前面的任务重复：dup-1"; old data unchanged |
| Valid import | Uploaded one valid task | Replaced the list with one Doing task; stats and columns updated |
| Export | Clicked export and captured the Blob | 508 bytes, 2 tasks, 7 fields, pretty JSON, parseable |
| Navigation | Clicked "进行中" | `is-active` and `aria-current="page"` correct; list shows only that status |
| 375px narrow | 375×812 iframe screenshot | Sidebar stacks on top, nav scrolls horizontally, stats in two columns, full-width new-task button, single-column board |

### 3.3 Server acceptance (direct HTTP requests)

| Request | Result |
| --- | --- |
| `GET /` | 200, board HTML returned |
| `GET /app.mjs` | 200, full module source returned |
| `GET /domain.mjs` | 200, full module source returned |
| `GET /no-such-file.txt` | 404 |
| `GET /..%2f..%2fWindows%2fwin.ini` | 403, no file outside the site root leaked |
| `GET /%00` | 400 |
| `POST` | 405 (verified by Trae, not independently reproduced here) |
| MIME | HTML/CSS/JS correct (verified by Trae, not independently reproduced here) |

## 4. Coverage matrix

| API | Tests | Coverage |
| --- | --- | --- |
| `createTask` | 8 | Defaults, UUID, ISO timestamps, ignoring input id/timestamps, trim, empty title, 100/101-character boundary, emoji code points, invalid types/enums, optional description |
| `updateTask` | 5 | Patch-only updates, input not mutated, stable id/createdAt, refreshed updatedAt, ignored privileged fields, invalid patches, empty patch |
| `filterTasks` | 6 | No filter, `''`/`all`/`null`/`undefined`, title+description, case-insensitivity, status/priority combinations, invalid enums |
| `getStats` | 4 | Empty list, per-column counts, integer completion 0–100, invalid input |
| `parseImport` | 7 | Valid array, broken JSON, non-array, missing/invalid fields, duplicate ids, non-object entries, all-or-nothing failure, empty array, object input |
| `serializeTasks` | 2 | Pretty JSON, export/import round trip, missing description, non-array rejection |
| Constants/error type | 1 | STATUSES, PRIORITIES, ValidationError |

## 5. Not verified / limitations

1. `node --test` was run by Trae; DeepSeek could not rerun it locally because of the ACL block, but checked the raw TAP output in `artifacts/node-test.log` (not a summary) and confirmed 34/34 with test 16 `ok`.
2. POST 405 and MIME response headers were not independently re-checked by DeepSeek.
3. UI ran under `file://` with the real source, not through browser interaction with port 4179; server and page were verified separately.
4. The sub-560px dialog layout (status/priority stacked) was confirmed only by static CSS, not by a real-device screenshot.
5. Keyboard Tab order, focus trapping, and screen-reader behavior were not systematically tested.
6. Only Chromium was tested; Firefox, Safari, and real mobile devices were not.
7. Concurrent writes from multiple tabs and localStorage quota exhaustion were not tested.

These limitations do not change the "core functionality passes" verdict, but they mean full cross-platform, cross-IME, cross-browser acceptance cannot be claimed.

## 6. Reproduction commands

```powershell
cd D:/CustomBot/projects/team-taskboard
node --test domain.test.mjs
node --check domain.mjs
node --check app.mjs
node --check server.mjs
node server.mjs
```

A later rerun by Trae or another environment with normal shell access is recommended, with the raw output saved as build evidence.
