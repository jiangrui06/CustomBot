# Workspace interaction decisions

2026-12-31

Chat, assistant creation, projects and knowledge share a workspace. Previously the sidebar offered an unlabeled plus, the shortcut and menu had different effects, and suggestions did not explain the result of clicking. Both creation paths now open the editor. People can review drafts before sending and confirm before a role replaces their writing.

Keep Sidebar, NewBotDialog, MausAvatar, draft storage and existing theme tokens. The default light and dark themes have updated navigation and hierarchy. Other skins retain their palettes. The new vector portraits draw on the supplied example. Uploaded pictures still take precedence. Roles leave models and permissions intact. Filtering project members keeps selections. Local matches remain available if message search fails.

Keep maintaining the existing React components and CSS. A replacement workspace would duplicate navigation state and require separate asset licensing. Another component library would add theme maintenance. This change introduces no third-party code, images, fonts or dependencies.

Check both creation paths, IME input, clearing and retrying searches, per-chat drafts, member selection, narrow windows and light and dark themes. Run Chromium and Windows Electron with disposable profiles and local test endpoints.

- [Microsoft · Navigation design basics](https://learn.microsoft.com/en-us/windows/apps/design/basics/navigation-basics)
- [Linear · Search](https://linear.app/docs/search)
- [W3C · Dialog (Modal) Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- [W3C · Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
