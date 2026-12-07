# Trae post-recovery send readiness investigation (2026-12-04)

## Findings

Source/development preview 0.1.6, Windows, real Trae CN 3.4.28. Fixed repeated short readiness timeouts. No packaging or installed-app update. The historical two-minute delay lacks per-attempt traces and cannot be uniquely attributed. A complete replay with the old algorithm did not reproduce it (post-recovery dispatch 4.153 seconds, completion 14.830 seconds). However, minimized-window experiments reproduced a relevant mechanism: four consecutive timeouts among six one-second trials waiting for visibility, enablement and stability. The new helper passed three trials in 2.025, 2.026 and 2.044 seconds. document.visibilityState remained visible while minimized.

## Changes and validation

`server/trae-desktop-send.ts` allows five seconds per trial, bounded by 30 seconds overall, replacing one-second retries for up to five minutes. Closed/ambiguous targets fail immediately; other causes are classified with actionable guidance. The bound covers send readiness only, not total startup or model execution. `trae-desktop-launch.ts` rechecks cancellation and exact draft ownership before dispatch; no forced clicks, approval bypass or automatic resend. Optional `CUSTOMBOT_TRAE_TRACE_DIR` records stages and reasons without prompt text.

Before final native acceptance, 25 automated tests in five files and server TypeScript checking passed. Logs: `.local/trae-send-wait-tests.log`, `.local/trae-send-wait-typecheck.log`.

The authorized `PARALLEL-1796302816219/codex` test project and isolated profile were used. Requests originated in native CustomBot Electron group chat; real Trae executed and automatically returned results. No manual prompt/result transport. Native settings inspected the cancelled task as matched-result and confirmed release. With the corresponding Trae window minimized, the next B task reached readiness in **1.380 seconds**, dispatched in **8.347 seconds**, and completed in **24.749 seconds**, with zero readiness retries. B returned UNKNOWN; its native message body contained neither A canary. Four commands each executed once, with matching completion files. Independent verification and SHA-256 evidence passed. Test Electron, services and owned Trae window were closed; no listeners on 9087/9088 or active.json remained.

## Intermediate evidence and limitations

The first B answer after restart omitted UNKNOWN and returned only its task marker. Its body contained no A canary, but that answer assertion remains incomplete; the executed command was not replayed. A release file left by earlier cleanup caused the cancelled command to finish before restart. This round therefore proves recovery of a cancelled, completed task after restart, not restart while its command remains blocked; that scenario retains earlier baseline evidence. Window lookup and unsupported CDP window-method failures occurred before dispatch. Final minimization validated the owned PID, project title and Win32 minimized state.

A probe draft was externally appended to and safely rejected; it was not overwritten and is preserved in `preserved-edited-test-draft.txt`. Workspace trust was approved only for the isolated directory. An incidental notification task was recovered using a real desktop-exited inspection, without deleting its lock. The isolated profile ultimately paused Chief notifications explicitly; a zero notification limit alone must not be assumed sufficient.

Evidence: `.local/trae-send-wait-baseline-20261204/` and `.local/trae-send-wait-fixed-20261204/`, including reports, traces, unsuccessful attempts, screenshot and verification.json. Probe: `.local/trae-actionability-repeated.mjs`; final continuation: `.local/trae-send-wait-last-20261204.mjs`; verification: `.local/verify-trae-send-wait.mjs`. Continuation scripts are bound to this run and must not be treated as fresh repeatable dispatch tests.

No two-minute wait occurred in the final test. This does not guarantee instant recovery across versions, overlays or machine loads, nor uniquely establish the historical incident's cause.

Follow-up: a fresh release file and continuous same-PID heartbeat now prove cancellation and restart while the original command runs. See [real acceptance](trae-live-cancel-restart-20261204.en.md).
