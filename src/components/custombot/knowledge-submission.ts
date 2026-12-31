import { t } from "@/lib/i18n";
import { randomUuid } from "@/lib/random-uuid";
import { ApiError } from "@/state/api";
import { api } from "@/state/store";

const root = "/api/custombot/knowledge";

/** Confirm only this operation in its original library, never a name match. */
export async function documentReceipt(library: string, requestId: string) {
  try {
    const receipt = await api<{ id: string; libraryId: string }>(`${root}/receipts/${requestId}`, { cache: "no-store" });
    if (receipt?.id && receipt.libraryId === library && receipt.id !== library) return receipt.id;
  } catch (error) {
    // Absence is different from an unavailable or mismatched receipt. In
    // particular, never lose the last request id during an offline edit.
    if (error instanceof ApiError && error.status === 404) return null;
  }
}

type Input = { library: string; name: string; text: string };

/** One manual form, from the first save until all its edits have been confirmed. */
export class KnowledgeSubmission {
  private pending?: Input & { requestId: string };
  private saved?: Input & { id: string };

  async submit(input: Input) {
    const { library, name, text } = input;
    const prior = this.pending;
    const sameFile = prior?.library === library && prior.name === name;
    if (sameFile && prior.text !== text) {
      // The user kept typing while the original receipt was unavailable.
      const id = await documentReceipt(library, prior.requestId);
      if (id === undefined) throw new Error(t("custombot.importUnconfirmed"));
      if (id) this.saved = { ...prior, id };
    }
    const requestId = sameFile && prior.text === text ? prior.requestId : randomUuid();
    const previous = this.saved;
    const expectedDocument = previous?.library === library && previous.name === name
      ? { id: previous.id, text: previous.text } : undefined;
    this.pending = { ...input, requestId };
    let id: string;
    try {
      const result = await api<{ id: string }>(`${root}/${library}`, {
        method: "POST", body: JSON.stringify({ name, text, requestId, overwrite: !!expectedDocument, expectedDocument }),
      });
      if (!result?.id) throw new Error(t("custombot.importUnconfirmed"));
      id = result.id;
    } catch (error) {
      if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 408) {
        this.pending = undefined;
        throw error;
      }
      const receipt = await documentReceipt(library, requestId);
      if (!receipt) throw new Error(t("custombot.importUnconfirmed"));
      id = receipt;
    }
    this.saved = { ...input, id };
    this.pending = undefined;
  }
}
