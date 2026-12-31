# CustomBot phase 7 fixes and verification

2026-12-28 · [简体中文](custombot-phase-7-2026-12-28.zh-CN.md) · [繁體中文](custombot-phase-7-2026-12-28.zh-TW.md)

## Behavior and data boundaries

| Area | Expected behavior and verification |
| --- | --- |
| 18 Models | Check the connection revision on read and selection. Discard stale catalogs and reject a change before commit with 409. Manually entered models still work. |
| 04 Knowledge editing | Scope renaming and editing by document ID. A late save confirms only the submitted revision. Local owner drafts stay in a separate table in the knowledge database, outside search and graph results. A database backup includes drafts. |
| 17 First project task | Keep the conversation, original send ID and payload together. Offer manual retry after reload, then clear the record on confirmation. Preserve newer drafts. If browser storage is blocked, only the live page retains state. |
| 04, 10, 19 Creation and imports | Reuse the submission key for the same form. A new form can intentionally create another item with the same name. Keep the assistant receipt with its record and commit knowledge receipts with the corresponding writes. Look up an import receipt after disconnection and allow another check if unresolved. |
| 11, 13 Retrieval and graph | Verify positions against the source text associated with a hit. Resolve ambiguous names across the library even when only the first 150 nodes are shown. Skip hidden document bodies. |
| 14 Review | Count failures before limiting the summary to 20 entries per category. Prioritize failed tools and keep links to source records. |
| 15 Checks | Require exactly one passing result per file and full test name. A protocol error after a tool ran reports an incomplete action. Only retry an oversized request when the payload gets smaller. |

## Design and maintenance

Reuse connection revisions, send identities, SQLite, FTS5 and Vitest reports. Deduplication by name would suppress deliberate repeats. Another queue would duplicate existing delivery logic. The official references below informed the design. No new third-party code or dependencies were added. Update the required list when renaming a critical test.

## Verification scope

Isolated Windows services and temporary databases. Chrome and Electron covered delayed replies, disconnection, reload, retry, citations and review cards using local model endpoints and test CLIs. No production accounts, installation, packaging, publishing or remote repository changes.

2026-12-28 · [React](https://react.dev/learn/preserving-and-resetting-state) · [Web Storage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) · [If-Match](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/If-Match) · [Stripe](https://docs.stripe.com/api/idempotent_requests) · [SQLite](https://www.sqlite.org/lang_transaction.html) · [FTS5](https://www.sqlite.org/fts5.html#the_snippet_function) · [Vitest](https://vitest.dev/guide/reporters.html)
