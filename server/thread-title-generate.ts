// Generated thread titles: automatic for new threads, and "Regenerate title" whenever the person asks. The engine's
// one-shot text call, given 10 seconds once it starts, its reply cleaned to a title or null.
import type { ModelSelection, ProviderInstance } from "./contracts.ts";
import { backgroundTextSlots, type JobSlots } from "./job-slots.ts";
import { titleFromLlm } from "./store.ts";
import { threadTitlePrompt, type ThreadTitleSource } from "./thread-title.ts";

export const THREAD_TITLE_TIMEOUT_MS = 10_000;

/** The first message already supplied a title. Keep it when the automatic title
 * would take the same single local slot as the reply. One-shot calls on these
 * compatible servers use the instance default, even on a thread with an override. */
export function generateFirstMessageTitle(
  provider: Pick<ProviderInstance, "instanceId" | "models" | "singleSlotModel" | "generateText">,
  text: string,
  foreground: Pick<ModelSelection, "instanceId" | "model">,
): Promise<string | null> {
  if (provider.singleSlotModel && provider.instanceId === foreground.instanceId) {
    const titleModel = provider.models.default;
    const model = foreground.model || titleModel;
    if (model === titleModel && provider.singleSlotModel(model) === true) return Promise.resolve(null);
  }
  return generateThreadTitle(provider, text);
}

/** A person sees the title soon, so the call waits ahead of background upkeep for a free slot. Past its 10 s the answer
 * is null at once, but the slot is held until the engine call has really ended: its process still counts until then. */
export async function generateThreadTitle(
  provider: { generateText?: (prompt: string, options?: { signal?: AbortSignal }) => Promise<string> },
  text: string,
  source: ThreadTitleSource = "first-message",
  slots: JobSlots = backgroundTextSlots,
): Promise<string | null> {
  const prompt = threadTitlePrompt(text, source);
  return new Promise<string | null>((answer) => {
    void slots.run(async () => {
      const expiry = new AbortController();
      const timer = setTimeout(() => {
        expiry.abort();
        answer(null);
      }, THREAD_TITLE_TIMEOUT_MS);
      try {
        answer(titleFromLlm(await provider.generateText!(prompt, { signal: expiry.signal })));
      } catch {
        answer(null);
      } finally {
        clearTimeout(timer);
      }
    }, { interactive: true }).catch(() => answer(null));
  });
}
