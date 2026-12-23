# Knowledge and memory

## Library

The first visit opens the overview. A saved preference takes precedence. The graph follows the application theme. Node size reflects the number of distinct referring notes in the library graph. Click or press Space to preview. Double-click, press Enter or choose **Read note** to read the full text with a local graph and incoming and outgoing links. Narrow windows place related notes below the text.

Drag the background to pan or a node to reposition it. Zoom with the wheel or the plus and minus buttons. Click the percentage to reset. Turn on **Node motion** to let dots and labels drift together. Links follow the dots. Hover over a node to hold it still. Turn motion off to freeze the graph in place. This setting does not change notes or references. Motion starts paused when the system requests reduced motion. Collapsing the graph stops layout and animation. Use the file list to switch documents. In-app navigation retains drafts in memory. Save before reloading or closing.

## Groups and references

The first inline `#tag` starting with a letter takes precedence, followed by the parent folder. Remaining notes use the most referenced page among themselves and their direct targets when at least two notes cite that page. The remaining groups are **Other links** and **Unlinked**. Groups are for navigation only. Filtering preserves original link resolution. Reference lists retain cross-group links. Recent views are local to the current view.

Edges come from Markdown links and `[[wiki links]]`. Code spans, invalid links and ambiguous targets are ignored. The graph covers the first 150 files. The list exposes every file. Saving and reverting reuse version checks and search indexing. Opening a file reads local content only.

## Assistant memory

Select an assistant to browse active, disabled and deleted memories. Rows show the source path, excerpt and timestamp when available. Open an entry to edit, disable, move it to trash or restore it. The memory graph is scoped to the selected assistant and state, separate from the shared library.

<details>
<summary>Earlier design decisions and acceptance records</summary>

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

</details>
