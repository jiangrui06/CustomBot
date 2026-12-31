# CustomBot phase 6 fixes and verification

2026-12-27 · Windows · Baseline `75182d8` with local changes · [简体中文](custombot-phase-6-2026-12-27.zh-CN.md) · [繁體中文](custombot-phase-6-2026-12-27.zh-TW.md)

## Issues covered

| ID | Cause and change | Isolated verification |
| --- | --- | --- |
| 09 | Automatic selection and a model named `default` shared a bot ID. The service now distinguishes the requested choice, the verified model and the submission. Retries also check the connection configuration, verification time and bot identity. | Force a creation conflict, change models and inspect what the test process receives. Repeated renaming after conflicts uses one verification. Drop a successful response and reconcile the same submission. Confirm a single bot and a second model call only after explicit verification. |
| 17 | Project creation copied the first task into recurring room instructions. Only the separate bulletin field now supplies those instructions. Creating without starting leaves a goal draft in the new conversation. Starting immediately uses the existing group send path. | Inspect the bulletin and history index in the second request. Check draft reload, recovery after refusal, one persisted message for a repeated send ID, a narrow window and existing room edits. Restart and compare a 12,000-character bulletin verbatim. Reject overlong input without creating a room. |
| 18 | An endpoint or key could change while the display name and instance ID stayed constant. The service assigns an opaque revision to the connection configuration and account state. Both the UI and the final write check the source, destination, permissions and scope. | Change the endpoint or just the key during review, then rotate a key between confirmation and persistence. The stale request returns 409 without changing the thread or bot default. Review again and check the model, credential and request count observed by the local service. |

## Compatibility and maintenance

- A creation receipt lasts for up to 120 seconds after verification in the same service process. Expiration or configuration changes require a new check. Old records contain only the resolved model. When that value is `default`, an explicit selection can reuse the old bot. Automatic selection creates a separate bot and leaves existing bots intact.
- An existing bulletin may contain user-written instructions. It remains editable in room settings and is preserved verbatim. The first task title may still appear in the history index, which identifies historic entries as past notes.
- Current interactive switches carry the reviewed revision. Older clients and automatic recovery retain their existing calls. Revisions expire on process restart. Saving a confirmed retry clears its own error for that thread. Other errors follow their existing lifecycle.

## Design references and scope

On 2026-12-27 we compared the OpenMausBot `868a474` task and room flows with [Stripe request retries](https://docs.stripe.com/api/idempotent_requests), [HTTP preconditions](https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1.1) and [React state snapshots](https://react.dev/learn/state-as-a-snapshot). The changes reuse verification records, drafts, confirmation UI, HTTP and desktop messaging. Sharing the comparison function keeps client and host checks aligned. This avoids maintaining a persistent retry table, data migration or a second permission system. These design references add no third-party source, runtime dependencies or licensing obligations.

Tests used isolated copies, temporary profiles and local test projects. The running service, Chrome 159 and Electron 43.7.9 used local HTTP endpoints and repository CLI fixtures to verify requests and stored results. Separate automated tests covered trusted desktop messages. Personal accounts, paid online inference and installer runs were outside this verification.
