# CustomBot · A tour of a project chat

[Project home](README.en.md) · [User guide](custombot-guide.en.md) · [简体中文](showcase.zh-CN.md) · [繁體中文](showcase.zh-TW.md)

Open the four replies about today’s route, quote the proposal back in the group and check the files the team delivered. The 47-second demo loops below. Open the video for playback controls.

[Watch the 47s video](https://cdn.jsdelivr.net/gh/jiangrui06/CustomBot@a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4) · [Download MP4 (1.3 MB)](https://raw.githubusercontent.com/jiangrui06/CustomBot/a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4) · [Skip to screenshots](#find-the-right-teammates)

<p align="center">
  <a href="https://cdn.jsdelivr.net/gh/jiangrui06/CustomBot@a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="media/group-topic.png" />
      <img src="media/group-workspace-full.webp" width="100%" alt="The chief and three teammates discuss the home screen of a travel app, then open the itinerary and list of stops" />
    </picture>
  </a>
</p>

**00:00** Meet the team · **00:08** Check assignments · **00:13** Read a thread · **00:23** Follow up in the group · **00:37** Inspect files

*The recording and screenshots show the 0.1.6 desktop interface in Simplified Chinese, with sample data and scripted replies in an isolated workspace.*

## Find the right teammates

On desktop, open **Assistants** and search by name or role. Start a private chat to check what each assistant can do, then create a project group and choose a lead. Here Codex builds the interface, WorkBuddy analyzes data and ZCode reviews and tests.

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
