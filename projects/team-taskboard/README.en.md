# Offline Task Board (team-taskboard)

An offline task board built with plain HTML / CSS / JavaScript ES Modules. No third-party dependencies. All data lives in the browser's localStorage, so it keeps working with no network.

## Run

```bash
node server.mjs
```

Open <http://127.0.0.1:4179>. The server binds only to `127.0.0.1:4179`, serves files from this directory only, and rejects path traversal (out-of-root requests return 403).

Requires Node.js 18+ (developed and verified on Node.js 22).

## Features

- Create, edit and delete tasks
- Three columns: To do / In progress / Done, with one-click status moves on each card
- High / medium / low priority, with a priority filter in the toolbar
- Keyword search across titles and descriptions; search and filters combine
- Stats: total, to do, in progress, done and completion rate
- Automatic localStorage persistence; corrupted local data is backed up before the list resets
- JSON export / import; a failed import never overwrites existing data
- Responsive layout: the sidebar becomes a top nav and the board collapses to one column on narrow screens
- UI copy is Simplified Chinese (per the requirement); this document is English

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `styles.css` | Styling and responsive layout |
| `app.mjs` | Rendering, interactions, localStorage, import/export |
| `domain.mjs` | Pure business logic, DOM-free and independently testable |
| `server.mjs` | Local static server (127.0.0.1:4179, path traversal guarded) |
| `README.zh-CN.md` / `README.zh-TW.md` / `README.en.md` | Documentation |

## Task shape

```json
{
  "id": "0b7d6a2e-9f43-4d3a-8f1c-1d2b3c4d5e6f",
  "title": "Improve login error messages",
  "description": "Cover network failures and wrong-password cases",
  "status": "todo",
  "priority": "high",
  "createdAt": "2026-11-26T12:00:00.000Z",
  "updatedAt": "2026-11-26T12:00:00.000Z"
}
```

- `status`: `todo` | `doing` | `done`
- `priority`: `low` | `medium` | `high`
- `title`: 1–100 characters after trimming
- `createdAt` / `updatedAt`: any string accepted by `Date.parse` (exported as ISO 8601)

## Domain API (`domain.mjs`)

### `createTask(input)`

- `input` must be an object; `title` is required and validated; `description` defaults to `''`
- `status` defaults to `todo`, `priority` to `medium`; invalid values throw `ValidationError`
- Generates `id` (UUID), `createdAt` and `updatedAt`; same-name fields in the input are ignored
- Returns a new task

### `updateTask(task, patch)`

- `task` must have a valid `id`, `status` and `priority`, otherwise it throws
- Accepts only `title` / `description` / `status` / `priority`; `id` and `createdAt` never change
- Refreshes `updatedAt`, returns a new object and leaves the input untouched

### `filterTasks(tasks, { query, status, priority })`

- Returns a new array; `query` is a case-insensitive substring match over title and description
- `status` / `priority` values of `''`, `'all'`, `null` or `undefined` disable that filter
- Any other invalid enum value throws `ValidationError`

### `getStats(tasks)`

Returns:

```js
{ total, todo, doing, done, completionRate }
```

`completionRate` is an integer percentage from 0 to 100 (`0` when there are no tasks).

### `parseImport(json)`

- Accepts a JSON string; empty input, invalid JSON or a non-array payload throws
- Every record must carry a valid `id`, `title`, `description` (may be omitted and becomes `''`), `status`, `priority`, `createdAt` and `updatedAt`
- `id` must be a non-empty string and unique across the file; duplicates throw
- The whole import fails on any invalid record — no partial results. The UI replaces existing data only after a successful parse

### `serializeTasks(tasks)`

Returns a pretty-printed JSON array string that `parseImport` can read back.

### `ValidationError`

All validation failures throw `ValidationError` (`error.name === 'ValidationError'` with a `field` property). Messages are in Chinese.

## Import / export format

- Exported file is an array of task objects, named like `tasks-2026-11-26.json`
- Import uses the same format; a successful import replaces all current tasks, a failed one keeps existing data and reports the reason

## Scope notes

- `domain.test.mjs` belongs to the tester (DeepSeek); no test files ship in this repo
- Opening `index.html` via `file://` limits ES Module and localStorage behavior; use `server.mjs` instead
