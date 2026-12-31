# Group workspace design decision

2026-12-31 · CustomBot 9388c00

Desktop shortcuts use two columns and retain collapsible tools and icon mode. Members have a fixed square portrait, with only the name and role column growing. Illustrated eyes use the existing avatar clock and per-character outlines for gaze and blinking on hover. Following [Windows motion guidance](https://learn.microsoft.com/en-us/windows/apps/design/signature-experiences/motion) and [WCAG guidance on interaction animations](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html), reduced motion disables these effects. Verify pointer entry, exit and window resizing in a browser. No new runtime dependency is needed.

The selected layout puts project groups first, with illustrated portraits, threaded replies and an optional Lakeside theme. Direct messages, other themes, custom portraits and existing permissions remain available.

Reuse the upstream Sidebar, GroupView, message attachment endpoint, quote composer and skin preferences. The right pane shows one tool at a time and becomes a dialog on narrow screens. A separate store or send flow would split drafts and access checks. Threads use explicit reply references and confirmed room turn metadata. Older messages without links stay independent. File access remains scoped to a message and text previews stop at 64 KB.

Consulted [Slack threads](https://slack.com/help/articles/115000769927-Use-threads-to-organize-discussions) and [Microsoft adaptive navigation](https://learn.microsoft.com/en-us/windows/apps/design/controls/navigationview). These vendor-maintained guides informed interaction choices only. The design uses existing dependencies and selected artwork. No external implementation or brand assets were imported. Maintain the desktop skin list and protocol fields together.

Verify with component tests, isolated quote and reload tests, and browser checks covering group switching, attachments, threads, the assistant library, theme changes and narrow screens. Sample replies use the fixture engine.
