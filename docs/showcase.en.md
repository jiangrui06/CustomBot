# CustomBot · A tour of a project chat

[Project home](README.en.md) · [User guide](custombot-guide.en.md) · [简体中文](showcase.zh-CN.md) · [繁體中文](showcase.zh-TW.md)

Follow a team designing a city walks app. These four screenshots show the 0.1.6 desktop layout running from source, with sample data and scripted replies. The itinerary is an example project.

[Watch the new group chat demo · Windows 0.1.6](media/group-workspace.mp4)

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

## Run 20 tests across three projects

Run these commands from the repository root with Node.js 24. They cover the ticket counter, release rules and duplicate imports, in that order.

```sh
node --test docs/examples/ticket-status/tickets.test.mjs
node --test docs/examples/release-check/release.test.mjs
node --test docs/examples/ticket-import/merge.test.mjs docs/examples/ticket-import/edge.test.mjs
```

[Ticket counter](examples/ticket-status) · [Release checker](examples/release-check) · [Ticket fix and original implementation](examples/ticket-import) · [Warehouse input and output](examples/warehouse)
