import { afterEach, describe, expect, it, vi } from "vitest";
import { recordEvents } from "../testing/events.ts";
import { advertisedContextWindow, OpenAICompatDriver } from "./openai-compat.ts";
import { calculationOptions, classifyReasoning, extendedReasoningBudget, needsExtendedReasoning } from "./llama-thinking.ts";
import type { SendTurnInput } from "../contracts.ts";

const name = "local-alias";
const problem = "仓库有120件商品，至少保留30件，每箱不超过8件。求最多能装满多少箱，若每箱改成6件再计算一次。";
const brief = problem + "只给两行答案。";
const defaults = {
  total_slots: 1, chat_template: "<think> ... </think>",
  default_generation_settings: { n_ctx: 8192, params: {} },
};
afterEach(() => vi.unstubAllGlobals());

async function fixture({
  url = "http://127.0.0.1:32221/v1", owner = "llamacpp", tools = false, props = defaults,
} = {}) {
  const calls: Record<string, unknown>[] = [];
  const settings = { props, propsAvailable: true };
  vi.stubGlobal("fetch", async (input: string | URL, init?: RequestInit) => {
    const path = new URL(input).pathname;
    if (path === "/v1/models") return Response.json({ data: [{ id: name, owned_by: owner, meta: { n_ctx: 8192, n_ctx_train: 262144 } }, { id: "other" }] });
    if (path === "/props") return settings.propsAvailable ? Response.json(settings.props) : new Response(null, { status: 404 });
    if (path !== "/v1/chat/completions") return new Response(null, { status: 404 });
    calls.push(JSON.parse(String(init?.body)));
    return new Response(
      'data: {"choices":[{"delta":{"reasoning_content":"working"}}]}\n' +
      'data: {"choices":[{"delta":{"content":"OK"},"finish_reason":"stop"}]}\n' +
      "data: [DONE]\n", { headers: { "content-type": "text/event-stream" } },
    );
  });
  const instance = await OpenAICompatDriver.create({
    instanceId: "local-reasoning", displayName: "Local", enabled: true, environment: {},
    config: { url, tools, model: name, apiKeyEnv: "TEST_KEY", key: "test-only", reasoningEfforts: { [name]: ["high"] } },
  });
  async function turn(text = "请只回复 OK", variant?: string, model = name, history?: string, userTextLength?: number, reasoningTask?: SendTurnInput["reasoningTask"]) {
    const recorder = recordEvents(instance.adapter);
    try {
      await instance.adapter.sendTurn({ threadId: "chat-" + calls.length, model, variant, text, userTextLength, reasoningTask,
        transcript: history ? [{ role: "user", text: history }, { role: "assistant", text: "OK" }] : undefined });
      await recorder.until(event => event.type === "turn.completed");
      expect(recorder.events).toContainEqual(expect.objectContaining({ type: "item.completed", itemType: "assistant_text", text: "OK" }));
      return calls.at(-1)!;
    } finally { recorder.stop(); }
  }
  return { instance, settings, turn };
}

describe("local llama.cpp thinking on text turns", () => {
  it.each([
    [brief, "calculation"],
    ["貨車至多裝 36 箱，必須留 2 個位置，若每批裝 4 箱，求最多能載幾批？只給答案。", "calculation"],
    ["Determine the maximum cost given 15 seats, at least 2 vans and at most 6 seats per van. Answers only.", "calculation"],
    [problem, "extended"], [problem + "请逐步推导，只给出结果。", "extended"],
    ["证明不等式对所有整数成立，若 x 至少为 1 且小于 5，计算 3 个特例，只给答案。", "extended"],
    ["请翻译：" + brief, "standard"], ["只给答案，算一下 3+4+5。", "standard"],
  ])("selects the compact approach only for explicit numeric tasks %#", (text, expected) => {
    expect(classifyReasoning(text)).toBe(expected);
  });

  it("preserves replay and leaves narrow allowances untouched", () => {
    const history = [{ role: "system" as const, content: "policy" }, { role: "user" as const, content: brief }];
    const result = calculationOptions(history, 5632);
    expect(result.reasoning_budget_tokens).toBe(3072);
    expect(result.messages?.[0].content).toMatch(/^policy/);
    expect(result.messages?.[1].content).toBe(brief);
    expect(history[0].content).toBe("policy");
    expect(calculationOptions(history, 3072)).toEqual({});
    expect(calculationOptions(history, 1536)).toEqual({});
  });

  it("keeps the hint off the wire and applies guidance only to the eligible turn", async () => {
    const { instance, turn } = await fixture();
    try {
      const wrapped = "Host note. " + brief + " Host suffix.";
      const result = await turn(wrapped, undefined, name, undefined, brief.length, classifyReasoning(brief));
      expect(result.reasoning_budget_tokens).toBe(3072);
      expect(result.messages).toEqual(expect.arrayContaining([expect.objectContaining({ role: "user", content: wrapped })]));
      expect(JSON.stringify(result.messages)).toContain("compact table");
      for (const key of ["reasoningTask", "reasoning_effort", "max_tokens", "chat_template_kwargs"]) expect(result).not.toHaveProperty(key);
      expect((await turn(brief)).reasoning_budget_tokens).toBe(3072);
      for (const other of [await turn(brief, "high"), await turn("OK", undefined, name, brief),
        await turn(brief, undefined, name, "x".repeat(5000)), await turn(wrapped, undefined, name, undefined, 2, "standard")]) {
        expect(JSON.stringify(other.messages)).not.toContain("compact table");
      }
    } finally { await instance.dispose(); }
  });

  it.each([
    problem,
    "貨車至多裝 36 箱，必須留 2 個位置，若每批裝 4 箱，求最多能載幾批？",
    "Determine the minimum cost given 15 seats, at least 2 vans and at most 6 seats per van.",
    "请用数学归纳法证明这个等式对所有正整数成立。",
    "Prove that the sum of the first n odd numbers is a square.",
  ])("recognizes multi-constraint and proof requests %s", text => {
    expect(needsExtendedReasoning(text)).toBe(true);
  });

  it.each([
    "你好", "请认真思考一下，今天怎么样？", "帮我计算一下 15 加 8 等于几？",
    "订单 2026-12-28 共 3 个包裹，至少 1 个还未到，帮我查一下。",
    "翻译成英文：" + problem, "Summarize this: Prove that x and y are equal.",
    "想了解一下 Windows 11 如果要安装，必须是 TPM 2.0 和 8GB 内存吗？",
    "推理模型 Qwen 3.5 的 8B 和 4B 如果都要安装，必须登录吗？",
    "帮我证明下我已经登录成功。", "Prove that you are not a robot.",
    "只回复中站代号。", "这是周报。".repeat(850) + problem,
  ])("does not promote chat, quoted text or lookup %#", text => {
    expect(needsExtendedReasoning(text)).toBe(false);
  });

  it("fits the extra allowance to the active slot including history and reserves answer space", () => {
    const request = [{ role: "user" as const, content: problem }];
    const history = [{ role: "system" as const, content: "s".repeat(2974) }, { role: "assistant" as const, content: "a".repeat(58) },
      { role: "user" as const, content: "u".repeat(1072) }];
    expect(extendedReasoningBudget(request, 32768)).toBe(6144);
    expect(extendedReasoningBudget(history, 8192)).toBe(5632);
    expect(extendedReasoningBudget(history, 4096)).toBe(1536);
    expect(extendedReasoningBudget(request, 2048)).toBeUndefined();
    expect(extendedReasoningBudget(request)).toBeUndefined();
    expect(extendedReasoningBudget([...Array(6).fill(history[0]), ...history], 8192)).toBeUndefined();
    expect(extendedReasoningBudget([{ role: "tool", content: "data" }, ...request], 8192)).toBeUndefined();
    expect(extendedReasoningBudget([{ role: "user", content: [] }, ...request], 8192)).toBeUndefined();
    expect(extendedReasoningBudget([{ role: "user", content: "1,".repeat(1800) }, ...request], 8192)).toBeLessThanOrEqual(8192 - 3600 - 1024);
  });

  it("uses only the current task hint with host prefixes and suffixes, and respects slot refresh", async () => {
    const { instance, settings, turn } = await fixture();
    try {
      const wrapped = "Host notes. " + problem + " Delivery note.";
      const expanded = await turn(wrapped, undefined, name, undefined, problem.length, "extended");
      expect(expanded.reasoning_budget_tokens).toBeGreaterThanOrEqual(5120);
      for (const key of ["reasoningTask", "reasoning_effort", "max_tokens", "chat_template_kwargs"]) expect(expanded).not.toHaveProperty(key);
      expect((await turn(problem)).reasoning_budget_tokens).toBeGreaterThan(1024);
      expect((await turn(wrapped, undefined, name, undefined, 2, "standard")).reasoning_budget_tokens).toBe(256);
      expect((await turn(wrapped, undefined, name, undefined, 2)).reasoning_budget_tokens).toBe(256);
      expect((await turn("OK", undefined, name, problem)).reasoning_budget_tokens).toBe(256);
      expect((await turn(problem, undefined, name, "x".repeat(5000))).reasoning_budget_tokens).toBe(512);
      expect(await turn(problem, "high")).not.toHaveProperty("reasoning_budget_tokens");
      settings.props = { ...defaults, default_generation_settings: { n_ctx: 2048, params: {} } };
      await instance.refreshModels?.();
      expect((await turn(problem)).reasoning_budget_tokens).toBe(256);
      expect((await turn(problem.repeat(3))).reasoning_budget_tokens).toBe(1024);
    } finally { await instance.dispose(); }
  });

  it("bounds thinking on the first turn without disabling it, limiting output or overriding explicit effort", async () => {
    const { instance, turn, settings } = await fixture();
    try {
      const first = await turn();
      expect(first.reasoning_budget_tokens).toBe(256);
      expect(instance.singleSlotModel?.(name)).toBe(true);
      expect(instance.singleSlotModel?.("other")).toBe(false);
      for (const key of ["reasoning_effort", "chat_template_kwargs", "max_tokens", "max_completion_tokens"]) {
        expect(first).not.toHaveProperty(key);
      }
      const high = await turn("OK", "high");
      expect(high.reasoning_effort).toBe("high");
      expect(high).not.toHaveProperty("reasoning_budget_tokens");
      const normal = await turn("x".repeat(215));
      expect(normal.reasoning_budget_tokens).toBe(1024);
      expect(normal.reasoning_budget_message).toMatch(/answer/i);
      expect(first).not.toHaveProperty("reasoning_budget_message");
      expect((await turn("x".repeat(6200))).reasoning_budget_tokens).toBe(512);
      expect(await turn("x".repeat(6200), "high")).not.toHaveProperty("reasoning_budget_tokens");
      expect(await turn("OK", undefined, "other")).not.toHaveProperty("reasoning_budget_tokens");
      settings.props = { ...defaults, total_slots: 2 };
      await instance.refreshModels?.();
      expect(instance.singleSlotModel?.(name)).toBe(false);
      expect(await turn()).not.toHaveProperty("reasoning_budget_tokens");
    } finally { await instance.dispose(); }
  });

  it("excludes the host clock and recollections from the short-turn decision", async () => {
    const { instance, turn } = await fixture();
    try {
      const text = "Current time when this message was sent: Sunday, 2026-12-27 01:32 Asia/Shanghai (China, UTC+08:00).\n\n只回复 OKQ";
      expect((await turn(text, undefined, name, undefined, 7)).reasoning_budget_tokens).toBe(256);
    } finally { await instance.dispose(); }
  });

  it("preserves the long-input budget while directing follow-ups to the latest request", async () => {
    const { instance, turn } = await fixture();
    try {
      const next = await turn("Recall the second name", undefined, name, "x".repeat(6200));
      expect(next.reasoning_budget_tokens).toBe(512);
      expect(next.reasoning_budget_message).toMatch(/latest/i);
      const first = await turn("x".repeat(6200));
      expect(first.reasoning_budget_message).toBe(next.reasoning_budget_message);
      expect(first.reasoning_budget_message).toMatch(/format/i);
    } finally { await instance.dispose(); }
  });

  it("uses the active llama.cpp window if props disappear, never the training size or stale slot count", async () => {
    const { settings, instance } = await fixture();
    try {
      settings.props = { ...defaults, default_generation_settings: { n_ctx: 4096, params: {} } };
      await instance.refreshModels?.();
      expect(instance.models.options.find(o => o.id === name)?.contextWindow).toBe(4096);
      expect(instance.singleSlotModel?.(name)).toBe(true);
      settings.propsAvailable = false;
      await instance.refreshModels?.();
      expect(instance.models.options.find(o => o.id === name)?.contextWindow).toBe(8192);
      expect(instance.singleSlotModel?.(name)).toBe(false);
      expect(advertisedContextWindow({ owned_by: "llamacpp", meta: { n_ctx: -1, n_ctx_train: 262144 } })).toBeUndefined();
      expect(advertisedContextWindow({ meta: { n_ctx: 8192 } })).toBeUndefined();
    } finally { await instance.dispose(); }
  });

  it.each([
    { tools: true },
    { props: { ...defaults, chat_template: "plain" } },
    { props: { ...defaults, default_generation_settings: { n_ctx: 8192, params: { reasoning_budget_tokens: 48 } } } },
  ])("identifies the single slot independently of a default thinking budget %#", async options => {
    const { instance } = await fixture(options);
    try {
      await instance.refreshModels?.();
      expect(instance.singleSlotModel?.(name)).toBe(true);
      expect(instance.singleSlotModel?.("other")).toBe(false);
    } finally { await instance.dispose(); }
  });

  it("keeps a separate positive thinking allowance for tool calls, with the original schemas intact", async () => {
    const { instance, turn } = await fixture({ tools: true });
    try {
      const request = await turn("read the file");
      expect((await turn(brief)).reasoning_budget_tokens).toBe(256);
      expect((await turn(problem)).reasoning_budget_tokens).toBe(256);
      expect(request.tools).toBeDefined();
      expect(request.parallel_tool_calls).toBe(false);
      expect(request.reasoning_budget_message).toMatch(/tool/i);
      expect(request.reasoning_budget_tokens).toBe(256);
      expect(request).not.toHaveProperty("max_tokens");
      expect(await turn("read the file", "high")).not.toHaveProperty("reasoning_budget_tokens");
    } finally { await instance.dispose(); }
  });

  it.each([
    { url: "https://example.test/v1" },
    { owner: "other" },
    { props: { ...defaults, total_slots: 2 } },
    { props: { ...defaults, chat_template: "plain" } },
    { props: { ...defaults, default_generation_settings: { n_ctx: 8192, params: { reasoning_budget_message: "custom" } } } },
    { props: { ...defaults, default_generation_settings: { n_ctx: 8192, params: { reasoning_budget_tokens: 48 } } } },
  ])("leaves remote, unrelated and already configured requests alone %#", async options => {
    const { instance, turn } = await fixture(options);
    try {
      await instance.refreshModels?.();
      expect(await turn()).not.toHaveProperty("reasoning_budget_tokens");
      expect(await turn(problem)).not.toHaveProperty("reasoning_budget_tokens");
      const numeric = await turn(brief);
      expect(numeric).not.toHaveProperty("reasoning_budget_tokens");
      expect(JSON.stringify(numeric.messages)).not.toContain("compact table");
    } finally { await instance.dispose(); }
  });
});
