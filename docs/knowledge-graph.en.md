# Knowledge relationship graph

2026-11-26. Reuses existing knowledge read APIs; no changes to documents, bindings, or private assistant memories.

Selecting a library opens the graph with a file-list alternative. Nodes drift gently with synchronized edges. Click or press Enter/Space to read safe plain text. Pause, zoom and system reduced-motion preference are supported.

Edges represent explicit Markdown and wiki links within the selected library. No inferred semantic relationships, missing targets or ambiguous names; fenced/inline code is ignored. Private assistant memory is not automatically included; TXT/Markdown imports can be visualized. The first 150 files are displayed; all files remain accessible in the list.

Uses d3-force 3.0.0 (ISC, license retained in package) and @types/d3-force 3.0.10. Mature ESM layout compatible with React/Vite; React and existing APIs handle rendering/reading without another store. Smaller maintenance scope than a full graph editor. Bounded layout, SVG-only frame updates, canceled animation on unmount.

References checked 2026-11-26: https://d3js.org/d3-force/simulation , https://github.com/d3/d3-force , https://obsidian.md/help/plugins/graph . No branding assets copied.

Verification: five unit/component tests passed. Full build and real Chrome fixture interaction results are recorded in acceptance logs. Isolated examples do not modify user data. Raw private-memory integration and semantic edges are not claimed.

Layout update: knowledge is now a full main-area page, reusing the team-map navigation state and header structure. Library controls sit on the left, graph in the center, file reader on the right; narrow screens stack vertically. Closing returns to chat, without a modal.

Visual update: follows the supplied Obsidian screenshot with small gray nodes, thin edges, whitespace and a narrow file explorer. Toolbar exposes creation, import and access settings; search filters files. 22 component/parser/navigation/Chinese coverage tests passed; isolated Chrome fixtures cover reading, pause, narrow screens and reduced motion. Click files or nodes to read/edit content. Saving updates the original record and search index; cancel does not write. In-memory drafts survive navigation; save before reload/exit. Concurrent updates reject stale writes and deleted files are not recreated. Nine component/storage tests and real isolated API + Chrome save/cancel/draft/reload/conflict checks passed.

The graph starts collapsed and remembers the local display preference. Collapse stops graph animation/layout and loads only the selected file. The reader/editor fills the available space and remains mounted when toggling.

In the dark graph overview, node size reflects the number of distinct visible notes linking to a page. A gold ring marks the selected page. Follow incoming and outgoing references alongside the reader. Reciprocal references count in both directions.
