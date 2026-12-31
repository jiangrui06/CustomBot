# CustomBot · A tour of a project chat

[Project home](README.en.md) · [User guide](custombot-guide.en.md) · [简体中文](showcase.zh-CN.md) · [繁體中文](showcase.zh-TW.md)

Follow a team designing a city walks app. These four screenshots show the 0.1.6 desktop layout running from source, with sample data and scripted replies. The itinerary is an example project.

## Find the right teammates

In Advanced mode on desktop, open **Assistants** and search by name or role. Start a private chat to check what each assistant can do, then create a project group and choose a lead. Here Codex builds the interface, WorkBuddy analyzes data and ZCode reviews and tests.

![Four assistant cards with illustrated portraits, names and roles](media/group-crew.png)

## Follow one decision

The group is discussing routes, maps and narrow screens at once. Open the four replies under the home screen proposal to see just that discussion. **Follow up in the group** returns to the group composer with a quote you can review before sending.

![An itinerary and a list of stops in the group, with four replies about the home screen in the right pane](media/group-topic.png)

## See who got the task

Open **Group details → Handoffs** to match the chief’s requests with the replies. Then check **Files** for the work itself. For a private follow-up, open a chat from **Members**.

![The Handoffs panel shows three assignments and the replies from the team](media/group-handoffs.png)

## Check the files

The Files panel lists a Markdown itinerary and a CSV of stops shared in the loaded messages of this conversation. Text previews show the first 64 KB. Open the original attachment to review the rest. This screenshot uses the optional Lakeside theme.

![The Lakeside theme with the itinerary and list of stops in the Files panel](media/group-lake.png)

## Windows 0.1.5 recordings and projects

[From discovery to a group chat · 13 s](media/walkthrough.mp4) · [67-second demo](media/three-bot-relay.mp4)

These screenshots come from CustomBot 0.1.5 running on Windows. The development projects used isolated working directories. The warehouse orders are sample data.


<details>
<summary>See the earlier interface and project records</summary>

### Discover local tools

A scan found WorkBuddy and ZCode and marked both as awaiting verification. Select a tool and verify that it can reply before creating its bot. Local install paths are masked in this screenshot.

![Discover local tools](media/tool-discovery.png)

### See the team

The team map lists the lead assistant and four independent bots. It shows which engine each bot uses when you put together a project team.

![See the team](media/team-map.png)

### Build a release checker

WorkBuddy defined the three counts and ZCode consumed that interface. The screenshot shows the function ZCode returned in chat. A fully skipped batch stays on hold even when nothing failed. Codex rendered the decision as Markdown and DeepSeek Harness supplied five test fixtures.

![Build a release checker](media/release-rules.png)

The coordinator saved the three modules and ran them against the fixtures. A regression check caught JavaScript accepting a nested array, `[['pass']]`, as a passing status. After WorkBuddy corrected the parser, all five scenarios and all four input checks passed.

The first attempt to start DeepSeek Harness via its Windows batch entry failed on this machine. The installed desktop app’s CLI entry point successfully returned the five fixtures.

### Reproduce and fix duplicate imports

Codex encoded the expected ticket order after re-upload. WorkBuddy implemented an ID-based merge and ZCode added cases for duplicates in incoming and historical data. The screenshot shows ZCode’s test and the coordinator’s result from running it against both implementations.

![Reproduce and fix duplicate imports](media/ticket-regression.png)

### Review a business delivery

WorkBuddy attached the original orders and its restock sheet for Codex to check row by row. A and C need 29 units between them. Surplus units of B cannot cover either shortage.

![Review a business delivery](media/warehouse-review.png)

### Keep the acceptance record

The release rules, ticket regression and warehouse review were saved as three Markdown documents in the acceptance library. The screenshot shows the stored release-checker record open in the reader.

![Keep the acceptance record](media/knowledge.png)

</details>

## Run 20 tests across three projects

Run these commands from the repository root with Node.js 24. They cover the ticket counter, release rules and duplicate imports, in that order.

```sh
node --test docs/examples/ticket-status/tickets.test.mjs
node --test docs/examples/release-check/release.test.mjs
node --test docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
```

[Ticket counter](examples/ticket-status) · [Release checker](examples/release-check) · [Ticket fix and original implementation](examples/ticket-import) · [Warehouse input and output](examples/warehouse)
