# Offline Task Board — CSV Export Specification

> Phase: three-bot real collaboration, round 2 · Phase 1 (requirements & interface contract)
> Owner: WorkBuddy Reviewer
> Status: specification only; no business or test files changed, no tests executed.

## 1. Goal and scope

Add "Export CSV" to the existing offline task board. Reuse the already-committed `domain.mjs` / `app.mjs` / `index.html`. No dependencies introduced, nothing installed; changes are confined to the project directory `D:/CustomBot/projects/team-taskboard`.

Key constraints:

- CSV is export-only, for humans and spreadsheet software. It is **not** used to import back into the system.
- JSON import/export stays unchanged and is not affected.
- CSV export covers the **current filtered result** — the tasks visible on the board at that moment (what you see is what you export).

## 2. Responsibilities and file ownership (never edit the same file concurrently)

| File | Owner | Change this round |
| --- | --- | --- |
| `CSV-SPEC.zh-CN.md` / `.zh-TW.md` / `.en.md` | WorkBuddy Reviewer | Added in this phase (done) |
| `domain.mjs` | Trae Developer | Add named export `exportTasksCsv(tasks)`; do not change the existing 6 interfaces |
| `app.mjs` | Trae Developer | Import `exportTasksCsv`; extract shared visible-task filtering; add CSV download handler |
| `index.html` | Trae Developer | Add an "Export CSV" button in the sidebar |
| `styles.css` | Trae Developer | Change only if reusing `.btn .btn-ghost` is insufficient (prefer no change) |
| `domain.test.mjs` or a new CSV test file | DeepSeek Tester | Write CSV tests independently; do not edit business files |
| `CSV-TEST-REPORT.*` | DeepSeek Tester | Independent test report |

## 3. Interface contract: `exportTasksCsv(tasks)`

- Location: a **named export** `exportTasksCsv` in `domain.mjs`, in the same style as the existing pure functions (no DOM / localStorage dependency, runnable in both browser and Node.js).
- Signature: `exportTasksCsv(tasks) -> string`.
- Input: `tasks` must be an array of tasks.
- Return: the complete CSV string (including BOM prefix); **does not mutate the input**.
- Errors: validation failures throw `ValidationError` (reuse the `ValidationError` already exported from `domain.mjs`); never return partial results.

### 3.1 Fixed column order (header)

The header is exactly 7 lowercase camelCase field names in a fixed, immutable order, **not localized with the UI language**:

```
id,title,description,status,priority,createdAt,updatedAt
```

Rationale: one-to-one correspondence with `serializeTasks` and the JSON fields, which makes machine verification straightforward. Cell rules:

- `status` is exported as its raw enum `todo|doing|done`, `priority` as `low|medium|high`. **Do not substitute Chinese labels.**
- `createdAt` / `updatedAt` are exported as their raw ISO 8601 strings.
- An empty `description` becomes an empty cell.
- All values are treated as strings.

### 3.2 Output structure: UTF-8 BOM + CRLF

- The **first character** of the string must be the BOM: `\uFEFF` (U+FEFF). Note: this is the BOM character inside the string; when `app.mjs` downloads via `Blob`, it must be encoded as UTF-8 so the file begins with bytes `EF BB BF`.
- Every line terminates with `\r\n` (CRLF), including the header and the last record; the output therefore ends with CRLF.
- Equivalent algorithm: `'\uFEFF' + [headerLine, ...recordLines].map(line => line + '\r\n').join('')`.
- A bare `\n` must not be used as a line separator (except for newlines preserved inside quoted fields, see 3.3).

### 3.3 Comma / double-quote / newline escaping (RFC 4180)

For each cell string `v`:

1. If `v` contains `,` (comma), `"` (double quote), `\r` (carriage return) or `\n` (line feed), wrap the whole field in a pair of double quotes: `"` + processed content + `"`.
2. Replace every `"` inside the content with two `"` (`""`).
3. `\r` / `\n` inside a wrapped field are **preserved verbatim** (not normalized, not removed), so Excel can restore multi-line descriptions.
4. Fields without any of the above characters are left unquoted.

Examples:

| Raw value | CSV cell |
| --- | --- |
| `a,b` | `"a,b"` |
| `a"b` | `"a""b"` |
| `line1\nline2` | `"line1\nline2"` (newline preserved inside quotes) |

### 3.4 Formula injection protection (CSV Injection)

Run this step **before** the escaping in 3.3. For each cell string `v`:

- Dangerous if either holds:
  1. The first character of `v.trimStart()` is one of `=`, `+`, `-`, `@`;
  2. The first character of `v` is `\t` (U+0009), `\r` (U+000D) or `\n` (U+000A).
- On a match, prepend an ASCII single quote `'` to the **raw value**: `v = "'" + v`.
- The protected value then goes through the 3.3 escaping.

Examples:

| Raw value | Resulting cell |
| --- | --- |
| `=1+1` | `'=1+1` |
| `@SUM(A1:A2)` | `'@SUM(A1:A2)` |
| `- follow up` | `'- follow up` |
| `Fix login` | `Fix login` (no match) |

Note: the prefix exists only in the CSV file and does not affect task data in the system; since CSV is never imported back, stored data cannot be polluted.

### 3.5 Empty array

`exportTasksCsv([])` exports only the header line:

```
\uFEFFid,title,description,status,priority,createdAt,updatedAt\r\n
```

### 3.6 Invalid input

- `tasks` is not an array → throw `ValidationError('exportTasksCsv 需要任务数组')` (Chinese message consistent with the existing module).
- Any element is not a valid task object (not an object, missing a valid `id`, invalid `status`/`priority`) → throw `ValidationError`, no partial result.
- `title` must be a string; `title` being `null`/`undefined` or any other non-string → throw `ValidationError`.
- `description` being `null`/`undefined` does **not** throw: it is treated as an empty string and exported as an empty cell (consistent with 3.1 "an empty `description` is exported as an empty cell" and the existing semantics of `normalizeDescription` / `serializeTasks`). A `description` that is present and is a non-string (e.g. number, boolean, object) → throw `ValidationError`.
- Validation semantics match the existing `ValidationError` / `assertTask` behavior in `domain.mjs`.

## 4. UI contract

1. `index.html`: add an "Export CSV" button next to "Export JSON" in the `sidebar-foot`, suggested `id="export-csv-btn"`, reusing `.btn .btn-ghost .btn-block` styles for consistency; no new styles.
2. `app.mjs`:
   - Named-import `exportTasksCsv` from `domain.mjs`.
   - Extract a shared function (e.g. `getVisibleTasks()`) returning exactly the same filtering as `renderBoard()`; both `renderBoard()` and CSV export call it so the criteria stay identical. The filter triple is fixed:
     - `query: state.query`
     - `status: state.view === 'all' ? undefined : state.view`
     - `priority: state.priority === 'all' ? undefined : state.priority`
   - On "Export CSV" click: `const csv = exportTasksCsv(getVisibleTasks())`; download via `Blob([csv], { type: 'text/csv;charset=utf-8' })` + `URL.createObjectURL` + `<a download>`, filename `tasks-YYYY-MM-DD.csv` (date from `new Date().toISOString().slice(0, 10)`); revoke the URL and show a toast with the exported count.
   - Existing "Export JSON" / "Import JSON" logic stays **completely unchanged**: JSON export still exports **all** of `state.tasks` (not the filtered set), JSON import still replaces wholesale. Adding CSV must not affect either.
3. In a narrow window (≤900px) the button remains visible and clickable, using the existing responsive styles.
4. On failure, surface the error via the existing `toast(..., 'error')`; never fail silently.

## 5. Verifiable acceptance checks

1. `exportTasksCsv([])` returns BOM + header + `\r\n`, a single line.
2. A single task exports columns exactly in the 3.1 order, with `status/priority` as raw enums.
3. Comma fields are wrapped; double quotes are doubled; a multi-line description is wrapped with its newline preserved.
4. BOM is at the very start; every line ends with CRLF; no bare LF line separators.
5. Values starting with `=`, `+`, `-`, `@`, tab or newline are prefixed with `'`; ordinary Chinese titles are unaffected.
6. A non-array, and an array containing an invalid task element, both throw `ValidationError`.
7. The CSV rows from the UI match, one by one, the tasks visible after the current "status navigation + search + priority filter".
8. JSON export/import regression: JSON export still covers all tasks; invalid JSON still does not overwrite existing data.
9. The downloaded file is UTF-8 with BOM: Chinese text is not garbled in Excel/WPS and dangerous prefixes do not execute as formulas.
10. At ≤900px the "Export CSV" button is usable.

## 6. Out of scope for this phase

- Do not change the existing 6 interfaces or the task fields.
- Do not implement CSV import (CSV is not used to import back).
- No third-party libraries, no dependency installation.
- No tests were executed in this phase; test results and UI verification are produced by DeepSeek Tester in later phases. Nothing unexecuted may be claimed as passed.

## Review clarification (2026-11-27)

The coordinator accepts WorkBuddy finding C1: null/undefined description follows the existing domain semantics and exports an empty cell; other non-string types throw ValidationError. This supersedes the blanket non-string description rule in section 3.6. Title must still be a string.
