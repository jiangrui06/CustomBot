import { expect, it } from "vitest";
import { TurnResources } from "./turn-resources.ts";
import { claimProjectFolder } from "./project-folder-lease.ts";

it("does not let younger overlapping child requests overtake a waiting parent", () => {
  const r = new TurnResources(), a = { threadId: "a", generation: "1" }, b = { threadId: "b", generation: "1" }, c = { threadId: "c", generation: "1" };
  const parent = "project-folder:C:/project", child = parent + "/child";
  expect(r.claim(parent, a)).toBe(true); r.startWaiting(parent, b); r.release(a);
  expect(r.claim(child, c)).toBe(false); r.startWaiting(child, c);
  expect(r.claim(parent, b)).toBe(true); r.release(b); expect(r.claim(child, c)).toBe(true);
  r.release(c); r.startWaiting(parent, b); r.startWaiting(child, c); r.stopWaiting(parent, b);
  expect(r.claim(child, c)).toBe(true);
});

it("serializes two turns in one folder, releases on completion and allows independent folders", async () => {
  const resources = new TurnResources();
  const a = { threadId: "a", generation: "1" }, b = { threadId: "b", generation: "2" };
  await claimProjectFolder(resources, a, ".", () => true);
  let ran = false;
  const pending = claimProjectFolder(resources, b, ".", () => true).then(() => { ran = true; });
  await claimProjectFolder(resources, { threadId: "c", generation: "3" }, "../independent-project", () => true);
  expect(ran).toBe(false); resources.release(a); await pending; expect(ran).toBe(true);
});
it("protects overlapping parent and child folders and ignores late releases from an older generation", async () => {
  const resources = new TurnResources();
  const a = { threadId: "a", generation: "1" }, b = { threadId: "b", generation: "2" };
  await claimProjectFolder(resources, a, "./src", () => true);
  let ran = false;
  const waiting = claimProjectFolder(resources, b, ".", () => true).then(() => { ran = true; });
  expect(ran).toBe(false); resources.release(a); await waiting;
  resources.release({ ...b, generation: "old" });
  let active = true;
  const stopped = claimProjectFolder(resources, a, "./src/components", () => active);
  active = false; await expect(stopped).rejects.toThrow(); resources.release(b);
});
it("cancels a waiter without blocking the following turn", async () => {
  const resources = new TurnResources(); const a = { threadId: "a", generation: "1" }, b = { threadId: "b", generation: "2" };
  await claimProjectFolder(resources, a, ".", () => true);
  let active = true;
  const pending = claimProjectFolder(resources, b, ".", () => active);
  active = false; await expect(pending).rejects.toThrow("已停止"); resources.release(a);
  await claimProjectFolder(resources, { threadId: "c", generation: "3" }, ".", () => true);
});
