// A tiny real message through an engine the person just connected, so setup can say it works or what to fix.
import type { ProviderInstance } from "./contracts.ts";
import { engineFailureKind, engineFailureMessage } from "./drivers/engine-errors.ts";
import { redactSecretsInText } from "./redact.ts";
import { userError } from "./user-errors.ts";
import type { ServerErrorBody } from "../shared/server-text.ts";
import type { AiTestReason } from "../shared/ai-ranking.ts";

/** `reason`: the failure's kind, for the welcome's usage analytics; `error` stays the words people read. */
export type EngineCheck = { ok: true } | ({ ok: false; reason?: AiTestReason } & ServerErrorBody) | { ok: null };

const PROMPT = "This is a connection check. Reply with the single word OK.";
const TIMEOUT_MS = 90_000;
const SIGNED_OUT = /not logged in|please run \/login|\blogin required\b|\bauthentication required\b|\bauthentication_required\b|\bauth_required\b|not signed in|sign in again|invalid api key|invalid_api_key|\b401\b|unauthori[sz]ed/i;

/** What a failed check says: the provider's own refusal in plain words, a sign-in to make again, or its own short text. */
export function engineCheckError(name: string, message: string): string {
  if (SIGNED_OUT.test(message)) return `${name} is not signed in on this computer. Sign in, then check again.`;
  const plain = engineFailureMessage(name, message);
  if (plain) return plain;
  const said = redactSecretsInText(message.replace(/\s+/g, " ").trim()).slice(0, 300);
  return said ? `${name} couldn't answer: ${said}` : `${name} didn't answer. Check again in a minute.`;
}

export function engineCheckReason(message: string): AiTestReason {
  if (SIGNED_OUT.test(message)) return "signed_out";
  return engineFailureKind(message) ?? "other";
}

const running = new Map<string, Promise<EngineCheck>>();

export type CheckableEngine = Pick<ProviderInstance, "instanceId" | "displayName" | "driverKind" | "generateText" | "generateMemoryText">;

/** `ok: null` for an engine without a one-off call to check with; one check per engine at a time. A check that outlasts
 * `timeoutMs` fails then, whatever the engine does, and tells the engine to stop. */
export function checkEngine(instance: CheckableEngine, options: { timeoutMs?: number; model?: string; signal?: AbortSignal } = {}): Promise<EngineCheck> {
  // Codex and the ACP engines have only the background call: a fresh process with no tools, which is all a check needs.
  const call = instance.generateText ?? instance.generateMemoryText;
  if (!call) return Promise.resolve({ ok: null });
  const name = instance.displayName || instance.driverKind;
  if (options.signal?.aborted) return Promise.resolve({ ok: false, error: "Connection check cancelled" });
  const key = JSON.stringify([instance.instanceId, options.model]);
  const existing = options.signal ? undefined : running.get(key);
  if (existing) return existing;
  const timeoutMs = options.timeoutMs ?? TIMEOUT_MS;
  const pending = new Promise<EngineCheck>((resolve) => {
    const stop = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const finish = (result: EngineCheck) => { clearTimeout(timer); options.signal?.removeEventListener("abort", cancel); resolve(result); };
    const cancel = () => { stop.abort(); finish({ ok: false, error: "Connection check cancelled" }); };
    options.signal?.addEventListener("abort", cancel, { once: true });
    timer = setTimeout(() => {
      stop.abort();
      finish({ ok: false, reason: "timeout", ...userError("serverError.engineCheck.timeout", { name, seconds: String(Math.round(timeoutMs / 1000)) }) });
    }, timeoutMs);
    timer.unref?.();
    // Wrapped so a call that throws synchronously fails the check too.
    new Promise<string>((answer) => answer(call.call(instance, PROMPT, { timeoutMs, signal: stop.signal, ...(options.model ? { model: options.model } : {}) })))
      .then((answer): EngineCheck => {
        const text = answer.trim();
        if (!text) return { ok: false, reason: "empty", error: `${name} answered with nothing. Check again in a minute.` };
        // Some CLIs return upstream failures as ordinary assistant text. Only the
        // requested acknowledgement proves this particular check completed.
        if (/^[\s"'`*_]*ok[.!。！]?[\s"'`*_]*$/i.test(text)) return { ok: true };
        return { ok: false, reason: engineCheckReason(text), error: engineCheckError(name, text) };
      },
        (error): EngineCheck => {
          const message = error instanceof Error ? error.message : String(error);
          return { ok: false, reason: engineCheckReason(message), error: engineCheckError(name, message) };
        })
      .then(finish);
  }).finally(() => { if (!options.signal) running.delete(key); });
  if (!options.signal) running.set(key, pending);
  return pending;
}
