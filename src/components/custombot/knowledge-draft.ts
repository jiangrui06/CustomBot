import { randomUuid } from "@/lib/random-uuid";
import { ApiError } from "@/state/api";
import { t } from "@/lib/i18n";
import { api } from "@/state/store";
import type { GraphDocument } from "./knowledge-graph";

type Draft = { revision: string | null; text: string | null; original: string | null };
export type EditorDocument = GraphDocument & { draft?: Draft };
type Change = { revision: string; text: string | null };

// Retain only changes still waiting for a receipt, or in-memory edits when the
// server did not offer private drafts. Never put content in browser storage.
const pending = new Map<string, KnowledgeDraft>();
function warn(event: BeforeUnloadEvent) {
  if (pending.size) { event.preventDefault(); event.returnValue = ""; }
}

export class KnowledgeDraft {
  readonly id: string;
  readonly persistent: boolean;
  original: string;
  revision: string | null;
  text: string | null;
  private latest?: Change;
  private sending?: Change;
  private saving?: Promise<void>;
  private unconfirmed?: { publicationId: string; text: string };

  static open(doc: EditorDocument) {
    const waiting = pending.get(doc.id);
    return waiting && waiting.persistent === !!doc.draft ? waiting : new KnowledgeDraft(doc);
  }

  private constructor(doc: EditorDocument) {
    this.id = doc.id;
    this.persistent = !!doc.draft;
    this.revision = doc.draft?.revision ?? null;
    this.text = doc.draft?.text ?? null;
    this.original = doc.draft?.original ?? doc.text;
  }

  private release() {
    this.latest = undefined;
    if (pending.get(this.id) === this) pending.delete(this.id);
    if (!pending.size) window.removeEventListener("beforeunload", warn);
  }

  write(text: string | null) {
    if (text !== null) this.text = text;
    this.latest = { revision: randomUuid(), text };
    pending.set(this.id, this);
    window.addEventListener("beforeunload", warn);
    return this.flush();
  }

  flush() {
    if (!this.persistent || !this.latest) return Promise.resolve();
    this.saving ??= this.drain().finally(() => { this.saving = undefined; });
    return this.saving;
  }

  private async drain() {
    // A publish may have committed while its reply and our first read-back
    // both went missing. Resolve its revision before writing newer input.
    if (this.unconfirmed) await this.confirmPublication();
    // Serialize one document's writes, coalescing typing while the request is
    // in flight. Retry a lost response with exactly the same revision first.
    while (this.latest) {
      const change = this.sending ??= this.latest;
      const body = JSON.stringify({ ...change, expectedRevision: this.revision, original: change.text === null ? null : this.original });
      let result: { revision: string };
      try {
        result = await api<{revision:string}>(`/api/custombot/knowledge/documents/${this.id}/draft`, {
          method: "PUT", body, keepalive: new TextEncoder().encode(body).length < 60_000,
        });
      } catch (error) {
        // The pending publication can commit between the read and this PUT.
        // Retry once only if the exact receipt advanced our own revision.
        if (error instanceof ApiError && error.status === 409 && this.unconfirmed && await this.confirmPublication()) continue;
        if (error instanceof ApiError && [400, 403, 404, 409].includes(error.status)) this.sending = undefined;
        throw error;
      }
      if (result?.revision !== change.revision) throw new Error(t("custombot.importUnconfirmed"));
      this.unconfirmed = undefined;
      this.revision = change.revision;
      this.sending = undefined;
      if (this.latest === change) this.release();
    }
  }

  async cancel() {
    if (this.persistent) {
      try { await this.write(null); }
      catch (error) {
        // A newer persisted version belongs to another editor. Cancel this
        // editor's local edits only, leaving that version intact.
        if (!(error instanceof ApiError && error.status === 409)) throw error;
      }
    }
    this.text = null;
    this.release();
  }

  private async confirmPublication() {
    const attempt = this.unconfirmed;
    if (!attempt) return;
    const current = await api<EditorDocument>(`/api/custombot/knowledge/documents/${this.id}?editor=1`, { cache: "no-store" });
    if (this.unconfirmed !== attempt || current?.id !== this.id || current.text !== attempt.text ||
        current.draft?.revision !== attempt.publicationId || current.draft.text !== null || current.draft.original !== null) return;
    this.original = current.text;
    this.revision = current.draft.revision;
    this.unconfirmed = undefined;
    return current;
  }

  private async publish(text: string) {
    const recovered = this.unconfirmed && await this.confirmPublication();
    if (recovered && recovered.text === text) return recovered;
    const publicationId = this.unconfirmed?.text === text ? this.unconfirmed.publicationId : randomUuid();
    try {
      const updated = await api<EditorDocument>(`/api/custombot/knowledge/documents/${this.id}`, {
        method: "PUT", body: JSON.stringify({
          text, expectedText: this.original,
          ...(this.persistent ? { draftRevision: this.revision, publicationId } : {}),
        }),
      });
      if (updated?.id !== this.id || updated.text !== text || (this.persistent && !updated.draft?.revision)) {
        throw new Error(t("custombot.importUnconfirmed"));
      }
      this.unconfirmed = undefined;
      return updated;
    } catch (error) {
      if (!this.persistent || (error instanceof ApiError && error.status < 500 && error.status !== 408 && !this.unconfirmed)) throw error;
      this.unconfirmed = { publicationId, text };
      const confirmed = await this.confirmPublication().catch(() => undefined);
      if (!confirmed) throw error;
      return confirmed;
    }
  }

  async save(text: string) {
    const submitted = this.latest;
    await this.flush();
    const updated = await this.publish(text);
    this.original = updated.text;
    this.revision = updated.draft?.revision ?? null;
    if (!this.latest || this.latest === submitted) {
      this.text = null;
      this.release();
    }
    return updated;
  }
}
