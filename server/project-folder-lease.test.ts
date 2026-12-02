import { expect, it } from "vitest";
import { TurnResources } from "./turn-resources.ts";
import { claimProjectFolder } from "./project-folder-lease.ts";

it("serializes two turns in one folder, releases on completion and allows independent folders", async () => {
  const resources = new TurnResources();
  const a = { threadId: "a", generation: "1" }, b = { threadId: "b", generation: "2" };
  await claimProjectFolder(resources, a, ".", () => true);
  let ran = false;
  const pending = claimProjectFolder(resources, b, ".", () => true).then(() => { ran = true; });
  await claimProjectFolder(resources, { threadId: "c", generation: "3" }, "./src", () => true);
  expect(ran).toBe(false); resources.release(a); await pending; expect(ran).toBe(true);
});
it("cancels a waiter without blocking the following turn", async () => {
  const resources = new TurnResources(); const a = { threadId: "a", generation: "1" }, b = { threadId: "b", generation: "2" };
  await claimProjectFolder(resources, a, ".", () => true);
  let active = true;
  const pending = claimProjectFolder(resources, b, ".", () => active);
  active = false; await expect(pending).rejects.toThrow("已停止"); resources.release(a);
  await claimProjectFolder(resources, { threadId: "c", generation: "3" }, ".", () => true);
});
