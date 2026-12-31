# CustomBot phase 3 fixes and verification

2026-12-26 · Windows · Node.js 24.20.0 · Chrome 159 · Electron 43.7.9 · Baseline `75182d8` plus existing local edits · OpenMausBot reference `868a474`

## Fixes and results

| Review item | Cause and fix | Isolated verification |
| --- | --- | --- |
| 08 Search changed the selected branch | Previously, the first hit could trigger a branch write. In-chat find, sidebar search and Ctrl+K now share a read-only preview. Only “Continue on this branch” submits a change. The service checks the active leaf captured at preview time. | Starting on B, searching for A and closing previously made A the parent of the next message. The new preview issued zero writes and the next message still followed B. Explicit continuation wrote once. A change in another client returned 409 with both the leaf and rewind flag unchanged. After a fresh selection and restart, A0 through A3 were intact. |
| 12 Finding a message in a long conversation | Previously, every intermediate page was fetched in sequence. The service now reads a continuous window on the target branch by message ID. The preview requests at most 41 messages. It cancels superseded reads and leaves the original scroll container mounted. | Direct and group chats each held 10,000 messages with 200 preloaded. Additional reads fell from 49 pages and 9,800 messages to one page and 41 messages. Two requests including search. The original branch and scroll position survived delayed responses, query changes and return. |
| 13 Knowledge graph | Previously the UI loaded every document and computed layout on the main thread. Document writes now update the reference index in the same transaction. Older libraries are indexed in batches. One request provides nodes and edges, with text loaded on demand. | Four configurations with three trials each needed zero document reads to expand. Pressing Enter loaded one document. Saving the edit changed 1,500 edges to 1,491 as expected. The fallback also worked with workers disabled. |

### Measurements

- Chrome used the same synthetic history and query. The controlled 200-message case combined a 20-message snapshot with a first page of 180. Time from input to readable target included debounce. Single runs took 1,011 → 492 ms, with 468 ms in the integrated rerun. A separate run with the default 220 messages took 768 → 511 ms. In the isolated HTTP comparison, additional message response bodies fell from 1,895,427 to 7,684 bytes.
- Graph documents were about 1.5 KB each, with reduced motion enabled. The table shows the median of three runs from clicking expand to the frame after nodes and links rendered. The original audit timed only indexing and layout.

| Documents | Edges | Before | After | Body requests |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 20 | 60 ms | 49 ms | 10 → 0 |
| 50 | 100 | 179 ms | 92 ms | 50 → 0 |
| 150 | 300 | 569 ms | 218 ms | 150 → 0 |
| 150 | 1,500 | 691 ms | 307 ms | 150 → 0 |

None of the 12 regular runs on the new version recorded a browser main-thread task of at least 50 ms. The densest legacy library without an index took 604 ms to backfill and render once, with one 61 ms long task. With workers disabled, that configuration took 297 ms once. The 150-document cap remains. These local samples cannot establish the cause of another user's slowdown.

### Design decisions

- Existing message tables, branch resolution and permission checks remain in use. [SQLite JSON functions](https://www.sqlite.org/json1.html) project path fields and selected messages. The cache holds at most 32 threads and 32,000 links in total. Connection and data changes invalidate it. A cold read still scans thread links. Cancellation follows [React effect cleanup](https://react.dev/learn/synchronizing-with-effects) and [AbortController](https://developer.mozilla.org/en-US/docs/Web/API/AbortController/abort). The client still reconciles writes already sent.
- The implementation reuses [D3 force layout](https://d3js.org/d3-force/simulation), [Vite worker support](https://vite.dev/guide/features.html#web-workers) and [SQLite UPSERT](https://www.sqlite.org/lang_upsert.html). Graphs with at most 16 nodes and 48 edges compute locally. Larger layouts use a worker with a time-sliced fallback. The index trades a small amount of storage and write work for fewer repeated reads. Sources consulted on 2026-12-26. Dependency versions, licenses and architecture are unchanged. No new dependencies or third-party source code were added.

### Verification limits

- Targeted integrated regression covered 32 files with 282 passes and one shared computer control test skipped. A follow-up with version navigation covered 23 files with 227 passes. The two runs overlap. App, service and phone protocol type checks, lint for changed code and validation of all 16 language catalogs passed. The full repository suite was not run.
- The local service, SQLite and three isolated identities verified access to direct and group chats, including revocation during search. Across 34 threads with 34,000 messages, 51 of 68 hits were on active paths.
- IDs of unloaded siblings keep the version controls available. In Electron, searching from B and continuing on the much older A, then choosing “Next version”, restored the actual leaf on B, the follow-up message and the visible reply. A separate restart and task-switch test used 128 messages on A and 500 on B. The 80-message snapshot correctly restored A48 through A127. Team identity persistence across restarts was not tested.
- Electron covered search, return, sending a follow-up, explicitly switching, opening the graph and saving an edit. With 50 documents and 100 edges, expansion loaded zero bodies, opening loaded one and the edited local graph contained four nodes. The standalone dev service has desktop launch diagnostics disabled. Its documented 404 response was checked separately. Desktop screenshots were reviewed.
- Tests used separate source copies, profiles, databases and project directories. The repository test engine supplied replies. No live provider model was invoked. Existing user data was excluded. No installer or distribution archive was produced.
