# Chinese UI translation gaps

2026-11-26. Simplified Chinese was already the default, but its upstream catalog lacked 1,518 keys and fell back to English. The reported Anthropic API explanation, model hint and Amazon Bedrock form were among these gaps.

## Changes

- Complete both Chinese catalogs for all 11,918 current English keys. Preserve product/model names, protocols, commands, addresses and user-entered names.
- Localize hardcoded browser setup instructions, routine help, history attribution, the Bedrock default name and the Custom image-provider label. Attachment type identifiers already had a translation mapping and retain that implementation.
- Add full key coverage, repeated-placeholder parity and English-prose fallback checks, plus Chinese component assertions for the reported forms and image-provider choice.
- Reuse upstream i18n and saved language selection. No online translation dependency is added to the app. Some public English strings received translation-assisted drafts, followed by terminology, permissions, migration and command review. [OpenCC](https://github.com/nk2028/opencc-js) 1.4.2 was a one-time offline development tool for Traditional Chinese; its npm package license is MIT AND Apache-2.0, and it is not an application dependency.

## Validation and limits

- Upstream validation passes for 16 catalogs; both Chinese catalogs cover 100% of keys. Key coverage does not imply translation of external service output.
- Base regression: 125 tests in 12 files passed. Supplemental checks: 20 tests in two files passed, including four repeated catalog tests.
- Browser audit covers 31 normal/advanced settings pages and forms, including assistant, project and knowledge entry points. No complete English fallback explanations were detected; proper names are excluded.
- Evidence: `verification/custombot-0.1/chinese-settings-ai.png` and `chinese-browser-audit.json`.
- Model answers, third-party raw errors, model identifiers and user input are outside static localization.
- No installer or ZIP is generated. Distribution packages remain unchanged; only source and the source-based development preview are updated. Future packages require explicit user requests, as recorded in all three development-rule documents.

The Windows Electron source desktop verified the custom API and Bedrock forms; see `verification/custombot-0.1/chinese-desktop-ai.png`. All 26 native language/preference tests passed. `.local/Start-Preview.cmd` launches the source preview with the existing `.local/desktop-profile` on port 8897, leaving the upstream application on 8799 alone. Installer and ZIP hashes are unchanged. Test windows and the test server on 8899 are closed. Automatic approval blocked deletion of isolated temporary directories (blocked by policy), so those directories remain.
