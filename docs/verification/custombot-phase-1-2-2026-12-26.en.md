# CustomBot phase 1 and 2 fixes and acceptance

2026-12-26 · Windows · Node.js 24.20.0 · Source baseline `75182d8` · Compared with OpenMausBot `868a474`

## Behavior and verification

| ID | Behavior | Isolated acceptance |
| --- | --- | --- |
| 01 | Record permanent deletion intent and recover unfinished changes from the durable roster. Remove only the target bot’s archived memory and library bindings. | The real API and SQLite showed 2 archives and 1 binding reduced to zero. Reusing the ID restored neither. A second bot retained 2 archives and 1 binding, and its shared file stayed intact. The deleted test text was absent after restoring a new backup. |
| 02 | Release a claim for recovery only when the driver proves the turn never started. Stop and newer messages can veto takeover. | The controlled primary failed at initialization with zero submissions. Real Codex took over and wrote one line. The directory was reusable. A service test also covered manual retry with takeover disabled. |
| 03 | Read the complete current review. Prior verdicts, fragments and contradictory reports cannot independently grant a pass. | The live service rejected a report of 0/10 passing. A clear second-round pass after revision worked. Real Codex performed an independent review. |
| 04 | Bind requests to library identity and sequence. Validate document ownership before acting. | Chrome and an isolated service covered late responses, three consecutive creations, rapid switching, editing and deletion. Other libraries stayed intact. |
| 05 | Match profile, thread, turn and durable completion before releasing a stale lease. Process exit alone is insufficient. | Forced termination under a real SQLite writer lock with a scripted engine. A member that had reported was never repeated and the sender summarized once. Unconfirmed writes stayed protected. |
| 06 | Retry once only on confirmed, retryable non-start. Prompt for inspection after timeouts, disconnects and failures after dispatch. | Only one request reached the engine after a proven non-start. Stopping the host after real Codex appended a row but before acknowledgement left one row after restart, with no success claim. |
| 07 | Finished goal execution awaits review. Keep the local owner’s decision separate from the model report. Ordinary chat is unchanged. | Real Codex created artifacts in Electron. The delivered test reported 1 pass and 0 failures. A room approval and solo rejection survived restart. A manually triggered routine stayed pending across restart, accepted duplicate identical decisions and returned 409 for a conflict. |
| 14 | Match solo and room tools and attachments by turn ID, with access to source records. | Real Codex attached an artifact and test log in the room and a separate file in solo chat. Browser tests covered a controlled tool failure, missing evidence and opening hidden tool records. |

## Decisions and limits

Reuse the existing drivers, folder leases, SQLite store, messages and goal cards. Small state helpers add no third-party implementation or additional scheduler. Cross-store recovery, legacy state compatibility and regression coverage are the main ongoing costs. Consulted [SQLite secure deletion](https://sqlite.org/pragma.html#pragma_secure_delete), [Microsoft retry guidance](https://learn.microsoft.com/en-us/azure/architecture/patterns/retry) and [AWS guidance on idempotent retries](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/) on 2026-12-26.

- Existing external backups are unchanged. Old unowned records are isolated only before ID reuse and remain recoverable. No user data was scanned or migrated.
- Inspect uncertain writes and confirm the original tool has stopped before releasing a hold. Tool success covers the individual call. The local owner decides acceptance. The file list contains only attachments delivered in the conversation.
- No distribution build was produced. Other operating systems, every provider combination and a full repository run were outside this verification.

## Test record

Suites overlap. Automatic recovery passed 18/18, room coordination 31/31 and two additional scenarios 1/1 each. In the integrated copy, 75 goal tests, 150 cross-feature checks, 335 scheduling and evidence checks, 9 selected restart and related cases and 187 knowledge and store tests passed. Windows skipped one POSIX permission test by design. Three type checks and the 16-language catalog check passed. Live model runs used the local Codex CLI connected to its model service. Controlled engines supplied failure cases. Temporary profiles, workspaces and databases were separate from user data.
