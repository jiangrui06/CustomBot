# Simplified navigation and language access

2026-11-26. Retain upstream chat visuals without importing all of its navigation complexity. A persistent sidebar Settings button opens the application page with language selection at the top. Simplified Chinese remains the default; Traditional Chinese and English switch immediately. Departments, templates and import stay in Advanced mode. Users without an explicit mode preference default to Simple; explicit preferences remain intact.

Remove the section grip and the agent-row folder shortcut marked in the screenshot, tightening the row spacing. Keep collapse, keyboard reordering, new conversation, action menus and user data.

Verification: 88 navigation/mode/control component tests passed and the full build passed. Real Chrome verified both modes: direct settings access, Chinese→English→Traditional Chinese→Chinese switching, menu separation, and no removed controls on hover. See the current execution log for additional language regression results. Not every settings page was reaccepted; no installer was produced. Refresh the running page to apply the update.
