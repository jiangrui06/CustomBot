# AI settings consolidation

Date: 2026-11-30. Baseline: 74bcbf9976815d24aa678d556ab9cbcbf30c8dfa. The workspace contains substantial untracked implementation; existing work was preserved. No branch, commit, or installer was created.

## Behavior and reuse

The page previously stacked auto-adaptation, desktop tools, and providers. Connections now opens by default, reusing provider setup, accounts, endpoints, and hidden-provider recovery. Add Bot reuses scanning, manual configuration, and verified Bot creation. Desktop connections preserves the WorkBuddy / Trae compatibility entry points. No configuration store, driver, or dependency was added.

This reorganizes existing UI without changing protocols. Other views mount on first visit and remain mounted afterwards so switching preserves drafts and verification. Read-only workspaces do not expose add views. The simple list now says Configured instead of Ready, explaining that detection does not verify model access or quota.

## Validation

- All 93 tests in 14 related files passed, including 3 new tests covering default view, lazy mounting, draft retention, and read-only restrictions. Three stale branding assertions in two existing files were corrected.
- TypeScript, scoped lint, and the Vite frontend build passed. Existing dependency annotation and large chunk warnings remain; test logs contain existing localhost:3000 connection error output without test failures.
- Eight checks passed in real Electron with isolated data: default view, no automatic scan, original provider setup, real ZCode discovery, manual draft retention, desktop scan on demand, no horizontal overflow at 1000px, and no model verification/chat requests. Light and dark screenshots were inspected.
- Evidence: `.local/ai-hub-acceptance/report.json`, `connections.png`, `narrow-dark.png`; test log `.local/ai-hub-tests.log`. Acceptance processes and temporary data were cleaned up.
- Model calls, account quotas, and other platforms were not revalidated in this UI change. Existing user data was preserved. The development frontend build is updated; already open pages need reloading.
