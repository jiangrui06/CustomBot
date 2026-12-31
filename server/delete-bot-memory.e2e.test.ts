import { existsSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlOmb } from "../scripts/control-omb.ts";
import type { WireBot } from "../shared/wire.ts";

it("only rolls back an untouched first creation and preserves a second window's memory", async () => {
  const fixture = await launchVerificationServer();
  const base = fixture.info.url + "/api/bots";
  const create = async (key: string, status: number) => {
    const response = await fetch(base, {
      method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify({ name: "Independent", useDefaults: false }),
    });
    expect(response.status).toBe(status);
    return await response.json() as { bot: WireBot; rollbackTag?: string; replayed?: boolean };
  };
  const rollback = (id: string, tag?: string) => fetch(`${base}/${id}?rollback=creation`, {
    method: "DELETE", headers: tag ? { "If-Match": tag } : {},
  });
  try {
    const first = await create("test-creation-guard-001", 201);
    const keep = await create("test-creation-guard-002", 201);
    const id = keep.bot.id;
    expect((await rollback(id)).status).toBe(412);
    expect((await rollback(id, first.rollbackTag)).status).toBe(412);
    const file = `${base}/${id}/memory/file`;
    const saved = await fetch(file, { method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: "MEMORY.md", text: "second window" }) });
    expect(saved.status).toBe(200);
    const retry = await create("test-creation-guard-002", 200);
    expect(retry).toMatchObject({ bot: { id }, replayed: true });
    expect(retry.rollbackTag).toBeUndefined();
    expect((await rollback(id, keep.rollbackTag)).status).toBe(412);
    expect(await (await fetch(file)).json()).toMatchObject({ text: "second window" });
    const noted = await create("test-creation-guard-003", 201);
    expect(noted.rollbackTag).toEqual(expect.any(String));
    const notes = `${base}/${noted.bot.id}/memory/thread/${noted.bot.threadId}`;
    const note = { text: "new private conversation notes" };
    const written = await fetch(notes, { method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(note) });
    expect(written.status).toBe(200);
    expect((await rollback(noted.bot.id, noted.rollbackTag)).status).toBe(412);
    expect(await (await fetch(notes)).json()).toMatchObject(note);
    expect((await rollback(first.bot.id, first.rollbackTag)).status).toBe(200);
    expect((await fetch(file)).status).toBe(200);
  } finally { await fixture.close(); }
}, 90_000);

it("removes only a permanently deleted bot's archived memory and knowledge bindings before same-id recreation", async () => {
  const fixture = await launchVerificationServer();
  const root = "/api/custombot/knowledge";
  const call = async <T = unknown>(path: string, method = "GET", body?: unknown) => {
    const response = await fetch(fixture.info.url + path, {
      method, headers: { "content-type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = await response.json();
    expect(response.ok, JSON.stringify(data)).toBe(true);
    return data as T;
  };
  const create = (name: string, id?: string) => call<{ bot: WireBot }>("/api/bots", "POST", { id, name });
  const memories = (id: string) => call<{ files: { path: string; hash: string }[]; archives: unknown[] }>(`${root}/memory/${id}`);
  const bindings = (id: string) => call<{ ids: string[] }>(`${root}/bindings?scope=bot:${id}`);
  try {
    const { bot } = await create("旧成员");
    const { bot: kept } = await create("保留成员");
    const { id: library } = await call<{ id: string }>(root, "POST", { name: "共享资料" });
    const { id: doc } = await call<{ id: string }>(`${root}/${library}`, "POST", { name: "规则.md", text: "必须保留" });
    for (const id of [bot.id, kept.id]) {
      await call(`${root}/bindings?scope=bot:${id}`, "PUT", { ids: [library] });
      for (const action of ["disable", "delete"]) {
        const path = `memory/${action}.md`;
        await call(`/api/bots/${id}/memory/file`, "PUT", { path, text: `${action} ${id}` });
        const { files } = await memories(id);
        const { hash } = files.find(file => file.path === path)!;
        await call(`${root}/memory/${id}`, "POST", { action, path, expectedHash: hash });
      }
      expect((await memories(id)).archives).toHaveLength(2);
    }
    await call(`/api/bots/${bot.id}`, "DELETE");
    const db = new DatabaseSync(join(fixture.info.dataDir, "custombot-knowledge.db"), { readOnly: true });
    try {
      expect(db.prepare("SELECT id FROM memory_archive WHERE bot=?").all(bot.id)).toEqual([]);
      expect(db.prepare("SELECT scope FROM bindings WHERE scope=?").all(`bot:${bot.id}`)).toEqual([]);
      expect(db.prepare("SELECT id FROM memory_archive").all()).toHaveLength(2);
    } finally { db.close(); }
    const { bot: replacement } = await create("同 ID 新成员", bot.id);
    expect(replacement.id).toBe(bot.id);
    expect((await memories(replacement.id)).archives).toEqual([]);
    expect((await bindings(replacement.id)).ids).toEqual([]);
    expect((await memories(kept.id)).archives).toHaveLength(2);
    expect((await bindings(kept.id)).ids).toEqual([library]);
    expect((await call<{ text: string }>(`${root}/documents/${doc}`)).text).toBe("必须保留");
  } finally { await fixture.close(); }
}, 90_000);

it("deletes the memory journal and memory index with the bot", async () => {
  const fixture = await launchVerificationServer();
  const control = (...args: string[]) => runControlOmb([...args, "--url", fixture.info.url]);
  const api = async <T = unknown>(path: string, method = "GET", body?: unknown, status = 200): Promise<T> => {
    const response = await fetch(fixture.info.url + path, {
      method,
      headers: { "content-type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    expect(response.status, `${method} ${path}`).toBe(status);
    return response.json() as Promise<T>;
  };
  const memoryRows = (botId: string) => {
    const db = new DatabaseSync(join(fixture.info.dataDir, "messages.db"), { readOnly: true });
    try {
      const row = db.prepare("SELECT COUNT(*) AS n FROM memory_files WHERE bot_id = ?").get(botId) as { n: number };
      return row.n;
    } finally {
      db.close();
    }
  };
  try {
    const { bot } = await api<{ bot: WireBot }>("/api/bots", "POST", { name: "Forgotten" }, 201);
    const { bot: kept } = await api<{ bot: WireBot }>("/api/bots", "POST", { name: "Kept" }, 201);
    await api(`/api/bots/${bot.id}`, "PATCH", { memoryUpkeep: false });
    await api(`/api/bots/${kept.id}`, "PATCH", { memoryUpkeep: false });
    await api(`/api/bots/${bot.id}/memory/file`, "PUT", { path: "memory/notes.md", text: "vendor list\n" });
    await api(`/api/bots/${kept.id}/memory/file`, "PUT", { path: "memory/notes.md", text: "other notes\n" });
    const journal = await api<{ entries: unknown[] }>(`/api/bots/${bot.id}/memory/journal`);
    expect(journal.entries.length).toBeGreaterThan(0);
    expect((await api<{ entries: unknown[] }>(`/api/bots/${kept.id}/memory/journal`)).entries.length).toBeGreaterThan(0);
    const journalPath = join(fixture.info.dataDir, "memory-journal", `${bot.id}.ndjson`);
    const keptJournal = join(fixture.info.dataDir, "memory-journal", `${kept.id}.ndjson`);
    expect(existsSync(journalPath)).toBe(true);
    expect(existsSync(keptJournal)).toBe(true);
    await control("send", "--bot", bot.id, "--text", "Remember the vendor list.");
    expect(await control("wait", "--bot", bot.id, "--timeout", "30")).toMatchObject({ status: "settled" });
    await control("send", "--bot", kept.id, "--text", "Remember the other notes.");
    expect(await control("wait", "--bot", kept.id, "--timeout", "30")).toMatchObject({ status: "settled" });
    expect(memoryRows(bot.id)).toBeGreaterThan(0);
    const keptRows = memoryRows(kept.id);
    expect(keptRows).toBeGreaterThan(0);

    expect(await api(`/api/bots/${bot.id}`, "DELETE")).toEqual({ ok: true });

    expect(existsSync(journalPath)).toBe(false);
    expect(memoryRows(bot.id)).toBe(0);
    expect(existsSync(keptJournal)).toBe(true);
    expect(memoryRows(kept.id)).toBe(keptRows);
  } finally {
    await fixture.close();
  }
}, 90_000);
