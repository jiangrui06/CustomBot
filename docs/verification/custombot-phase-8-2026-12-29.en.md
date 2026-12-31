# CustomBot phase 8 fixes and verification

2026-12-29 · [简体中文](custombot-phase-8-2026-12-29.zh-CN.md) · [繁體中文](custombot-phase-8-2026-12-29.zh-TW.md)

| Operation | Data protection and acceptance criteria |
| --- | --- |
| Create a bot | Only the first successful request can receive a rollback tag. The server rechecks it before cleanup and at deletion. Keep the bot on replay or after another window edits it. Check private thread notes separately because the shared index omits them. If setup is uncertain, check the bot list first. Templates must preserve independently written memory. |
| Edit knowledge | After losing a publish response, verify the document and draft revisions against the publication ID. Recover manual creation by receipt. A delayed response acknowledges only the submitted text. Further writes must match the document ID and original text. |
| Projects and drafts | Reuse the project for the same form. Ask for review if messages or settings changed. Check the shared draft revision before restoring failed work. Preserve both the new draft and the original retry. If storage is unavailable, protection is limited to the page. |
| Reasoning settings | Model picks, effort, variants and resets share the model and connection checks. Expect HTTP 409 on a stale write and a successful fresh selection after reload. Changes to default reasoning affect only threads that follow the default. Independent threads retain their models and permissions. |
| Graph and search | Check ambiguous memory targets beyond the display limit. Mask embedded image data before indexing. Upgrade only affected search fields in older databases, preserving source, history, bindings and citation locations. |
| Quality gate | Run `node scripts/custombot-quality.mjs` in an isolated copy. Check exact names, unique matches and results. Both goal suites use host-specific readiness deadlines, check their own server PID and bound each health request. |

## Design choices

Reuse the existing bot lifecycle, submission receipts, draft storage, model checks and SQLite FTS5. Name-based deduplication would conflate distinct forms. Once a snippet loses its prefix, it can be impossible to identify image data. Maintain the write path, repair of existing indexes and regression tests together. The standards and official documentation below informed these changes. No external code was copied. Dependencies and license terms are unchanged.

2026-12-29 · [HTTP If-Match](https://www.rfc-editor.org/rfc/rfc9110.html#name-if-match) · [Stripe](https://docs.stripe.com/api/idempotent_requests) · [React](https://react.dev/learn/state-as-a-snapshot) · [Web Storage](https://html.spec.whatwg.org/multipage/webstorage.html) · [FTS5](https://www.sqlite.org/fts5.html#the_snippet_function) · [RFC 2397](https://www.rfc-editor.org/rfc/rfc2397.html)
