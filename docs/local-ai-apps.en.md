# Local AI application connections

2026-11-27. The preview's WorkBuddy and Trae entries were personal customAcp configurations referencing machine-specific .local demo scripts. Installers do not include those personal configurations.

Reuse existing ACP drivers, instance persistence and real reply checks. Read-only discovery checks standard Windows install locations, uninstall registration and running executable paths; no whole-disk traversal or account-content scanning. Connect and check explicitly saves a connection and sends a real reply check, which may consume provider quota. Missing, component-missing, unverified and passed states are distinct. Manual executable paths are supported. Discovery never overwrites existing named connections.

WorkBuddy uses its native installed runtime and local sign-in. Its adapter ships with the server without demo-machine paths. Credential bootstrap stays inside the native WorkBuddy child process, never returning keys to UI. Compatibility depends on native component versions.

Trae uses official CLI ACP. Desktop presence does not imply CLI presence. This machine lacks the CLI; installation/sign-in guidance is shown rather than presenting the old fixed-project desktop demo as general integration. No automatic third-party installation.

New chief assistants default to red; existing custom colors are retained. No new installer is generated in this change.

Sources reviewed 2026-11-27: https://www.codebuddy.ai/docs/cli/acp , https://docs.trae.cn/cli_agent-client-protocol , https://docs.trae.cn/cli_get-started-with-trae-cli-2 . No new third-party source or dependencies; reuse repository ACP and previously authored local adapter code. Maintenance boundaries are native versions and ACP.

Validation: 52 automated tests, client/server type checks and builds passed. A real WorkBuddy reply check returned ok:true. Trae has no CLI here and its model was not validated. Full desktop acceptance is recorded separately below.

Desktop acceptance: in an isolated Electron profile, both applications were detected, WorkBuddy connected and returned a real model reply, and rescanning worked. The red main assistant and brand icons were visually checked, along with the missing Trae CLI explanation and official guide links. Screenshot: .local/local-ai-desktop-acceptance.png; log: .local/local-ai-desktop-test.log. Test windows and services were closed without modifying user bot data.
