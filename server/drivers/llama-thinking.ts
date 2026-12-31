import type { OpenAIChatMessage } from "./openai-chat.ts";
import type { SendTurnInput } from "../contracts.ts";

// Classify the current human request only. A quoted problem can also be a translation
// or editing task. Length, numbers and a request to "think" alone are weak signals.
export function needsExtendedReasoning(text: string): boolean {
  if (text.length < 12 || text.length >= 4096) return false;
  if (/(?:翻[译譯]|[润潤]色|改[写寫]|摘要|[总總][结結]|提取|摘[录錄]|校[对對]|排版|[复複]述|\b(?:translate|rewrite|summari[sz]e|extract|proofread|reformat)\b)/i.test(text)) return false;
  const proof = /(?:[证證]明|推[导導]|\b(?:prove|derive)\b)/i;
  const mathematical = /(?:成立|公式|定理|等式|[函整质質素]数|[函整質素]數|[归歸][纳納]法|[数數]列|[极極]限|[几幾]何|[=<>≤≥]|\b(?:formula|equation|integer|numbers?|sum|theorem|induction|inequality|divisible)\b)/i;
  if (proof.test(text) && mathematical.test(text)) return true;
  const solve = /(?:求解|[计計]算(?![机機])|算出|解一道|算一下|求.{0,16}(?:最|值|解|概率|機率|路径|路徑)|[逻邏][辑輯]推理|推理出|\b(?:solve|calculate|compute|derive|determine|minimi[sz]e|maximi[sz]e|find the (?:minimum|maximum|earliest|shortest|probability))\b)/i;
  if (!solve.test(text)) return false;
  const conditions = text.match(/(?:依[赖賴]|前置|[条條]件|[约約]束|至少|至多|不超[过過]|不得|必[须須]|若|假[设設]|如果|[变變]更|改[成为為]|\b(?:depends? on|requires?|constraints?|at (?:least|most)|must|if|given|subject to)\b)/gi);
  const numbers = text.match(/\d+(?:\.\d+)?/g);
  return (conditions?.length ?? 0) >= 2 && ((numbers?.length ?? 0) >= 3 || (conditions?.length ?? 0) >= 4);
}

// A concise answer alone is not evidence of a simple task. Require numeric constraints
// and an explicit request for final values only. Never shorten proofs or explanations.
export function classifyReasoning(text: string): NonNullable<SendTurnInput["reasoningTask"]> {
  if (!needsExtendedReasoning(text)) return "standard";
  if (/(?:[证證]明|推[导導]|[论論][证證]|[详詳][细細]|逐步|分步|列出步[骤驟]|\b(?:prove|derive|justify|step.by.step|detailed)\b)/i.test(text)) return "extended";
  const finalOnly = /(?:只(?:需要?|要|给出?|給出?|[输輸]出|回[复覆]|返回|列出).{0,12}(?:答案|[结結]果|[数數]字|[数數]值)|(?:不要|[无無]需|不必)解[释釋]|\b(?:only (?:the )?(?:final )?(?:answers?|results?|numbers?|values?)|(?:answers?|results?) only|no explanation)\b)/i;
  return finalOnly.test(text) && (text.match(/\d+(?:\.\d+)?/g)?.length ?? 0) >= 3 ? "calculation" : "extended";
}

// Keep guidance local to the outgoing request. Mutating the replay array would
// silently change the instructions of later turns, including ordinary chat.
export function calculationOptions(messages: OpenAIChatMessage[], allowance: number) {
  if (allowance <= 3072) return {};
  const guide = "For this calculation, use a compact table of equations. Evaluate dependencies in order, recording which constraints determine each value. Recompute changed cases separately. Check each requested result once against the inputs, then finish. Avoid restating the problem or repeating checks. Use only the requested answer format.";
  const first = messages[0];
  const system: OpenAIChatMessage = { role: "system", content: guide };
  if (first?.role === "system" && typeof first.content !== "string") return {};
  const request = first?.role === "system"
    ? [{ ...first, content: first.content + "\n\n" + guide }, ...messages.slice(1)]
    : [system, ...messages];
  return { messages: request, reasoning_budget_tokens: 3072 };
}

// Estimate only for the extended tier. The active slot (not the training limit)
// must fit all messages, template overhead and at least 1024 tokens of answer room.
// No tokenizer request on the chat path. The estimate is not a hard output limit.
export function extendedReasoningBudget(messages: OpenAIChatMessage[], window?: number): number | undefined {
  if (!window || window < 4096) return;
  let available = window - 1024 - 32;
  for (const message of messages) {
    if (typeof message.content !== "string" || message.tool_calls || message.role === "tool" ||
      message.reasoning_content || message.reasoning || message.reasoning_details?.length) return;
    const estimate = Math.ceil(Buffer.byteLength(message.content) / 3);
    if (estimate >= available) return;
    // CSV, numeric tables and formulas can use one token per digit or delimiter.
    const units = message.content.replace(/[A-Za-z]+/g, "a").replace(/\s+/g, "").length;
    available -= 16 + Math.max(estimate, units);
    if (available < 1280) return;
  }
  return Math.min(6144, Math.floor(available / 256) * 256);
}
