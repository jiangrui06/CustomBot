# Reliability review — 2026-12-03

Status update: the reproduced defects and selected improvements below have been addressed by the subsequent fixes. This file preserves pre-fix review evidence.

[Subsequent fixes and acceptance](review-fixes-20261203.en.md)

[简体中文](reliability-review-20261203.zh-CN.md) / [繁體中文](reliability-review-20261203.zh-TW.md)

Scoped to current project leases, waiting, discovery diagnostics, verification history and group evidence; not a whole-repository security audit. No product-code edits or package generation.

## Isolated reproductions

1. P2: transient SQLite write contention becomes a task error. ProjectLeaseStore uses synchronous SQLite with a 1,000 ms timeout; BEGIN IMMEDIATE errors escape claim, and claimProjectFolder does not classify temporary busy conditions. A real isolated child held a write transaction for 1,800 ms; another connection's project claim threw database is locked rather than waiting. Synchronous waiting also blocks the service event loop. Classify retryable busy conditions with short transactions, asynchronous backoff and cancellation; do not automatically delete business leases. This is a real multi-process SQLite module reproduction, not a claimed native-chat reproduction.

2. P2: goal progress cards can miss evidence changes within a turn. Deduplication compares detail, responsible/waiting members and turn count, but not tools, attachments or changed outcomes. Adding an exact-turn successful tool message and repeating identical progress left zero tools on the card; finish populated one. This does not establish final evidence loss. Use evidence revisions or bounded snapshot comparisons with throttling rather than rescanning full history for each token.

Both reproduction assertions held (`.local/review-20261203/reproduction.log`); that is not a passing fix acceptance. Executed temporary test source was retained as `reproduction.test.ts.txt`, and the temporary server test was removed.

## Risks and improvements, not observed production failures

- Lease liveness uses only PID. Windows PID reuse could mistake another process for the original server and prevent recovery of a running orphan through the current UI. Verify process-start identity/service session; do not simply loosen unlock rules. Real PID reuse was not induced.
- Every waiting task polls durable Trae state and arbitration every 100 ms. More waiters amplify filesystem work and write contention. Existing release notifications plus bounded backoff could reduce this while retaining cross-instance checking.
- PATH diagnostics report ok and zero milliseconds before enumeration; successful provider inspection adds no success diagnostic. These are not complete stage timings. Distinguish discovery failures, absent tools and inactive services instead of treating an inactive Ollama as a scan failure.
- New scans only expire timed-out candidates, not candidates absent from the latest results. An old page may submit an old ID for 30 minutes. Real verification generally blocks missing installations, but cache semantics diverge from the visible list. Source-specific scan generations can invalidate rescanned sources while retaining untouched partial-scan sources.
- Goal outcomes display raw codes such as settled/provider_failed. Translate them and show owning task/instance and elapsed time for project waits instead of making users identify holds by PID alone.

Prioritize SQLite busy handling and evidence refresh, then recovery identity, diagnostics and wait visibility. Earlier successful native crash-recovery and three-vendor concurrency evidence remains valid; those runs did not cover these precise triggers.
