# CustomBot phase 4 fixes and verification

2026-12-27 · Windows · Baseline `75182d8` including local edits. Covers issues 09, 10, 11, 18 and 19 from the December 26 review.

## Results

| ID | Cause and change | Isolated checks in Chrome and Electron |
| --- | --- | --- |
| 09 | Setup treated verification, persistence and creation as one operation. Each stage now reports its own result. A creation-only retry is valid within 120 seconds of verification in the same process if configuration and the latest successful check still match. Expiry or credential changes require fresh verification with a quota notice. | A seeded assistant ID conflict returned 409. Removing the test conflict and retrying returned 201. One verification and one new assistant in total. Changing the model triggered another verification. |
| 10 | Imports overwrote duplicates by default and errors skipped refresh. Each file now has its own result, with skip, rename and confirmed overwrite options. A transaction checks document identity and content version. | Of eight files, two were created, one renamed, one overwritten and one skipped. Invalid UTF-8, a file over 512 KiB and a concurrent edit caused three expected rejections. Storage matched the list, with one history entry and no change in the other library. |
| 11 | Chat treated citations as local files. It now recognizes document paths first and opens saved text by ID in a read-only viewer. An offset and text digest validate the passage. | A conversation seeded with an actual retrieval link located a Chinese passage in long text containing emoji, with matching bracketed titles in chat, sidebar and reader. Esc returned focus. Legacy links opened the full text. An edit removed highlighting. Deleted documents and libraries showed an unavailable state. Chrome also verified ordinary download contents. |
| 18 | Confirmation previously depended on permission compatibility alone. It now covers the source connection, target account, billing, conversation and default model scope. | Switching within one connection required no extra prompt. Cancelling account and provider changes caused zero writes. After confirmation the next message reached the selected test connection. Full access stayed intact. Incompatible permissions switched to Ask with confirmation. |
| 19 | Closing the editor could race with an outstanding save. The dialog now explains that cancellation is unavailable and guards all exits and duplicate submissions. | Held real 409 and 201 responses. Close, Cancel, Esc and extra submits had no effect. Failure retained the draft and restored controls. Retrying created one assistant. |

## Decisions and compatibility

Reviewed December 26–27, 2026. The fixes reuse maintained project components, the current service and SQLite. Official references informed behavior only. No third-party code was copied. Dependency versions and licenses are unchanged. No new service or database migration is required.

- 09 and 19 use the retry semantics discussed by [Stripe](https://docs.stripe.com/api/idempotent_requests) and the behavior of [React useRef](https://react.dev/reference/react/useRef) and [MDN disabled](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/disabled). Temporary verification state expires on restart. Saving offers no misleading background cancellation action.
- 10 keeps the per-file API and [SQLite](https://www.sqlite.org/lang_transaction.html) transactions with strict decoding via [TextDecoder.fatal](https://developer.mozilla.org/en-US/docs/Web/API/TextDecoder/fatal). After a duplicate [HTTP 409](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/409) response, use its `version` as `expectedVersion` with `overwrite: true` only after explicit confirmation. Older callers sending only the overwrite flag receive 400. Stale versions return 409.
- 11 and 18 reuse [FTS5](https://www.sqlite.org/fts5.html), the existing reader components and confirmation dialog following [MDN dialog](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog) and [WAI-ARIA](https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/). No extra index or parallel permission rules are needed. An optional passage fragment grants no access.

## Coverage

The integrated regression run passed 659 tests across 34 files. An existing Windows condition skipped one Unix FIFO test. Server, UI and phone protocol type checks, lint for changed code and validation of 16 locale catalogs passed. The preview compiler warned about two existing `::highlight` selectors.

Each run used an isolated project, temporary home, configuration, ports, SQLite files and browser profile. Real Chrome, Windows Electron and the CustomBot service ran against a local compatible HTTP test endpoint and a test CLI. No existing accounts or user data were used. External model quality, actual billing and other platforms were outside this run. No distribution package was produced.
