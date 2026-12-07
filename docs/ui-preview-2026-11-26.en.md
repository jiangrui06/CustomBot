# UI preview and LAN model fix

2026-11-26

Reference: Pi Bot commit f4b8f89e2f90f20e650799e3166863d29c387765, https://github.com/w01fb0ss/PiBot . Reviewed chat header, messages, starter cards, sidebar, LICENSE and NOTICE. Its Apache-2.0 code depends on separate protocol, UI and state packages. This preview adapts existing CustomBot components and borrows information hierarchy; it imports no Pi Bot code, dependencies or branding. Maintenance stays within local styles and small component changes.

Changes: persistent search, compact bot rows, direct knowledge entry; left-aligned chat identity, distinct replies and tool records; empty-chat suggestions append editable drafts; grouped project fields, selected members, actual group folder and coordinator; consistent agent editor, knowledge and app-card styling. Existing tool disclosure, task states and attachment previews are reused without simulated progress.

LAN HTTP models: configured computer/browser integrations no longer block an entire text turn. These integrations are not mounted for that turn; remote cleartext image transmission remains blocked with translatable guidance. HTTPS and loopback capabilities remain unchanged. No model service or user keys were changed.

Validation scope: component tests, transport regressions, opt-in real-model driver check and browser interactions. The real check requires CUSTOMBOT_VERIFY_LAN=1 and does not establish image or computer-control acceptance. No installer was generated.
