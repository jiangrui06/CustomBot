# CustomBot · From tool discovery to delivery

[Project home](README.en.md) · [13-second desktop recording](media/walkthrough.mp4) · [简体中文](showcase.zh-CN.md) · [繁體中文](showcase.zh-TW.md)

These screenshots come from CustomBot 0.1.5 running on Windows. The development projects used isolated working directories. The warehouse orders are sample data.

## Discover local tools

A scan found WorkBuddy and ZCode and marked both as awaiting verification. Select a tool and verify that it can reply before creating its bot. Local install paths are masked in this screenshot.

![Discover local tools](media/tool-discovery.png)

## See the team

The team map lists the lead assistant and four independent bots. It shows which engine each bot uses when you put together a project team.

![See the team](media/team-map.png)

## Build a release checker

WorkBuddy defined the three counts and ZCode consumed that interface. The screenshot shows the function ZCode returned in chat. A fully skipped batch stays on hold even when nothing failed. Codex rendered the decision as Markdown and DeepSeek Harness supplied five test fixtures.

![Build a release checker](media/release-rules.png)

The coordinator saved the three modules and ran them against the fixtures. A regression check caught JavaScript accepting a nested array, `[['pass']]`, as a passing status. After WorkBuddy corrected the parser, all five scenarios and all four input checks passed.

The first attempt to start DeepSeek Harness via its Windows batch entry failed on this machine. The installed desktop app’s CLI entry point successfully returned the five fixtures.

## Reproduce and fix duplicate imports

Codex encoded the expected ticket order after re-upload. WorkBuddy implemented an ID-based merge and ZCode added cases for duplicates in incoming and historical data. The screenshot shows ZCode’s test and the coordinator’s result from running it against both implementations.

![Reproduce and fix duplicate imports](media/ticket-regression.png)

## Review a business delivery

WorkBuddy attached the original orders and its restock sheet for Codex to check row by row. A and C need 29 units between them. Surplus units of B cannot cover either shortage.

![Review a business delivery](media/warehouse-review.png)

## Keep the acceptance record

The release rules, ticket regression and warehouse review were saved as three Markdown documents in the acceptance library. The screenshot shows the stored release-checker record open in the reader.

![Keep the acceptance record](media/knowledge.png)

## Run the development examples

Run these commands from the repository root with Node.js. The two example projects contain 12 tests using the built-in Node.js test runner.

```sh
node --test docs/examples/release-check/release.test.mjs
node --test docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
```

[Release checker](examples/release-check) · [Ticket fix and original implementation](examples/ticket-import) · [Warehouse input and output](examples/warehouse)
