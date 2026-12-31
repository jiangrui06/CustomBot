import { expect, it } from "vitest";
import { launchVerificationServer } from "../scripts/control-omb.ts";
import { modelSwitchGuard } from "../shared/model-switch-guard.ts";
import type { WireBot } from "../shared/wire.ts";

it("keeps independent models when saving default reasoning and rejects a delayed second write", async () => {
  const fixture = await launchVerificationServer();
  const request = async (path: string, method = "GET", payload?: unknown, status = 200) => {
    const response = await fetch(fixture.info.url + path, {
      method, headers: { "content-type": "application/json" },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
    });
    const result = await response.json();
    expect(response.status, JSON.stringify(result)).toBe(status);
    return result;
  };
  try {
    const selection = { instanceId: "claude", model: "claude-sonnet-5" };
    const { bot } = await request("/api/bots", "POST", { name: "Defaults", modelSelection: selection }, 201) as { bot: WireBot };
    const path = `/api/bots/${bot.id}`;
    const task = `${path}/tasks/${bot.threadId}`;
    const { task: sibling } = await request(path + "/tasks", "POST", { title: "Follows" }, 201) as { task: { threadId: string } };
    const privateChoice = { instanceId: "claude", model: "claude-haiku-5-5" };
    await request(task, "PATCH", { modelSelection: privateChoice });
    const { instances } = await request("/api/instances") as { instances: { instanceId: string; connectionRevision?: string }[] };
    const revision = (id: string) => instances.find(item => item.instanceId === id)?.connectionRevision;
    expect(revision(selection.instanceId)).toBeTruthy();
    const next = { ...selection, effort: "high" };
    const patch = { modelSelection: next, updateBotDefault: true, keepThreadModels: true,
      switchGuard: modelSwitchGuard(revision, bot, bot, next, true) };
    await request(task, "PATCH", { ...patch, switchGuard: undefined }, 400);
    await request(task, "PATCH", { ...patch, approvalMode: "ask" }, 400);
    await request(task, "PATCH", patch);
    expect(await request(task, "PATCH", patch, 409)).toMatchObject({ errorKey: "serverError.model.switchChanged" });
    const { bot: updated } = await request(path) as { bot: WireBot };
    expect(updated.modelSelection).toEqual(next);
    expect(updated.tasks).toEqual(expect.arrayContaining([
      expect.objectContaining({ threadId: bot.threadId, followsBotModel: false, modelSelection: privateChoice }),
      expect.objectContaining({ threadId: sibling.threadId, followsBotModel: true, modelSelection: next }),
    ]));
  } finally {
    await fixture.close();
  }
}, 90_000);
