import { createRequire } from "node:module";
import { afterEach, describe, expect, it, vi } from "vitest";
// Dynamic vendor services intentionally stay outside the TypeScript application graph.
const { createZCodeAcp } = createRequire(import.meta.url)("./zcode-acp.cjs");
const cleanups: (() => void)[] = [];
afterEach(() => { cleanups.splice(0).forEach(f => f()); vi.useRealTimers(); });
function fixture(empty = false, timeout = 5000, preferred = true) {
  let listener: (value: any) => void = () => {};
  const unsubscribe = vi.fn(); const notify = vi.fn();
  const agent = {
    onDynamicSessionRuntimePreferencesRequest: () => () => ({ dispose: unsubscribe }),
    respondSessionRuntimePreferences: vi.fn(async () => {}),
    createSession: vi.fn(async () => ({ session: { sessionId: "session-one" } })),
    onDynamicSessionEvent: () => (fn: (value: any) => void) => { listener = fn; return { dispose: unsubscribe }; },
    sendPrompt: vi.fn(async (_params: any) => ({ accepted: true })),
    stopSessionRuntime: vi.fn(async () => {}), setModel: vi.fn(async () => {}),
  };
  const bridge = createZCodeAcp({ get: ({ channelName }: { channelName: string }) => channelName === "zcode-agent" ? agent : {
    getView: async () => ({ ...(preferred ? { preferredSelection: { providerId: "account:bigmodel-individual-coding-plan", modelId: "GLM-5.3", options: { reasoningLevel: "disabled" } } } : {}), providers: empty ? [] : [{ providerId: "account:bigmodel-individual-coding-plan", models: [{ modelId: "GLM-5.3", config: { optionSpecs: { reasoningLevel: { values: ["disabled", "high"] } } } }] }] }),
  } }, notify, timeout);
  cleanups.push(() => bridge.dispose());
  const emit = (type: string, payload: any, turnId = "turn-one") => listener({ type: "session.event", event: { eventId: "event", sessionId: "session-one", seq: 1, timestamp: Date.now(), type, turnId, payload } });
  const start = async () => {
    await bridge.request("session/new", { cwd: process.cwd(), mcpServers: [] });
    const promise = bridge.request("session/prompt", { sessionId: "session-one", prompt: [{ type: "text", text: "Reply OK" }] });
    await Promise.resolve();
    const inputId = agent.sendPrompt.mock.calls.at(-1)![0].inputId;
    emit("turn.started", { inputId });
    return { promise, inputId };
  };
  return { bridge, agent, notify, emit, start, unsubscribe, listener: (v: any) => listener(v) };
}
describe("ZCode native service ACP adapter", () => {
  it("advertises stable discovery-safe IDs and maps them back to native model selections", async () => {
    const f = fixture();
    const first = await f.bridge.request("session/new", { cwd: process.cwd() });
    const modelId = first.models.availableModels[0].modelId;
    expect(modelId).toMatch(/^zcode-[a-f0-9]{64}$/);
    expect(first.models.currentModelId).toBe(modelId);
    const second = await fixture().bridge.request("session/new", { cwd: process.cwd() });
    expect(second.models.currentModelId).toBe(modelId);
    await f.bridge.request("session/set_model", { sessionId: first.sessionId, modelId });
    expect(f.agent.setModel).toHaveBeenCalledWith(expect.objectContaining({ model: expect.objectContaining({ providerId: "account:bigmodel-individual-coding-plan", modelId: "GLM-5.3" }) }));
  });
  it("completes a new model selection using its native advertised reasoning levels", async () => {
    const f = fixture(false, 5000, false);
    await f.bridge.request("session/new", { cwd: process.cwd() });
    expect(f.agent.createSession.mock.calls[0]).toEqual([expect.objectContaining({ model: expect.objectContaining({ options: { reasoningLevel: "high" } }) })]);
  });
  it("rejects an account without executable models before creating a session", async () => {
    const f = fixture(true);
    await expect(f.bridge.request("session/new", { cwd: process.cwd() })).rejects.toThrow("没有可调用模型");
    expect(f.agent.createSession).not.toHaveBeenCalled();
  });
  it("passes MCP through and never treats the send ACK or another turn as completion", async () => {
    const f = fixture(); const { promise } = await f.start(); const done = vi.fn(); promise.then(done);
    f.emit("turn.completed", { response: "OLD", resultType: "success" }, "old-turn"); await Promise.resolve();
    expect(done).not.toHaveBeenCalled(); expect(f.notify).not.toHaveBeenCalled();
    f.emit("turn.completed", { response: "OK", resultType: "success" });
    expect(await promise).toEqual({ stopReason: "end_turn" });
    expect(f.notify).toHaveBeenCalledWith(expect.objectContaining({ params: expect.objectContaining({ update: expect.objectContaining({ content: { type: "text", text: "OK" } }) }) }));
    expect(f.agent.createSession.mock.calls[0]).toEqual([expect.objectContaining({ mode: "build", mcpServers: [] })]);
    expect(f.agent.createSession.mock.calls[0]).toEqual([expect.objectContaining({ model: expect.objectContaining({ options: { reasoningLevel: "disabled" } }) })]);
    expect(f.agent.sendPrompt.mock.calls[0][0].modelSelection.options).toEqual({ reasoningLevel: "disabled" });
  });
  it.each(["error_max_turns", "error_max_budget", "error_during_execution"])("rejects terminal %s even with response text", async resultType => {
    const f = fixture(); const { promise } = await f.start();
    f.emit("turn.completed", { response: "partial", resultType });
    await expect(promise).rejects.toThrow(resultType); expect(f.notify).not.toHaveBeenCalled();
  });
  it("rejects native failure and empty success responses", async () => {
    const f = fixture(); const { promise } = await f.start();
    f.emit("turn.failed", { error: { type: "AUTH", message: "subscription unavailable" } });
    await expect(promise).rejects.toThrow("subscription unavailable");
    const second = await f.start(); f.emit("turn.completed", { response: "", resultType: "success" });
    await expect(second.promise).rejects.toThrow("without a model response");
  });
  it("cancels the owned runtime and never emits a successful reply", async () => {
    const f = fixture(); const { promise } = await f.start();
    await f.bridge.request("session/cancel", { sessionId: "session-one" });
    expect(await promise).toEqual({ stopReason: "cancelled" }); expect(f.agent.stopSessionRuntime).toHaveBeenCalledOnce(); expect(f.notify).not.toHaveBeenCalled();
  });
  it("does not silently accept unsupported native interactive confirmation", async () => {
    const f = fixture(); const { promise } = await f.start();
    f.listener({ type: "permission.request", request: {} });
    await expect(promise).rejects.toThrow("interactive confirmation"); expect(f.agent.stopSessionRuntime).toHaveBeenCalledOnce();
  });
  it("rejects concurrent prompts and unsupported content", async () => {
    const f = fixture(); const { promise } = await f.start();
    await expect(f.bridge.request("session/prompt", { sessionId: "session-one", prompt: [] })).rejects.toThrow("already processing");
    f.emit("turn.completed", { resultType: "cancelled" }); await promise;
    await expect(f.bridge.request("session/prompt", { sessionId: "session-one", prompt: [{ type: "image" }] })).rejects.toThrow("text prompts only");
  });
  it("times out an ACK without a terminal event and stops the runtime", async () => {
    vi.useFakeTimers(); const f = fixture(false, 50); const { promise } = await f.start();
    const assertion = expect(promise).rejects.toThrow("timeout"); await vi.advanceTimersByTimeAsync(51); await assertion;
    expect(f.agent.stopSessionRuntime).toHaveBeenCalledOnce();
  });
  it("projects tool outcomes, selects only advertised models and releases subscriptions", async () => {
    const f = fixture(); const { promise } = await f.start();
    f.emit("tool.updated", { kind: "scheduled", toolCallId: "tool", toolName: "Read", input: { file: "README.md" } });
    f.emit("tool.updated", { kind: "error", toolCallId: "tool" });
    expect(f.notify.mock.calls.at(-1)![0].params.update.status).toBe("failed");
    f.emit("turn.completed", { response: "OK", resultType: "success" }); await promise;
    await expect(f.bridge.request("session/set_model", { sessionId: "session-one", modelId: "fake" })).rejects.toThrow("Unknown");
    await f.bridge.request("session/set_model", { sessionId: "session-one", modelId: JSON.stringify(["account:bigmodel-individual-coding-plan", "GLM-5.3"]) });
    expect(f.agent.setModel).toHaveBeenCalledOnce(); f.bridge.dispose(); expect(f.unsubscribe).toHaveBeenCalled();
  });
});
