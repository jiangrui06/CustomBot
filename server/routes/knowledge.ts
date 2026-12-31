import { z } from "zod";
import { importVersion, KnowledgeDraftConflict, KnowledgeImportConflict, KnowledgeStore, KnowledgeSubmissionConflict } from "../knowledge.ts";
import { manageMemory } from "../managed-memory.ts";
import { PASS, type RouteHandler } from "./table.ts";

export function createKnowledgeRoutes(store: KnowledgeStore, allowed: (auth: Parameters<RouteHandler>[0]["auth"]) => boolean, scopeOwner: (scope: string) => object | null | undefined): RouteHandler {
  return async ({ path, method, req, res, url, auth, json, readBody }) => {
    const root = "/api/custombot/knowledge";
    if (!path.startsWith(root)) return PASS;
    if (!allowed(auth)) return json(res, 403, { error: "只有本地工作空间拥有者可以管理知识库" });
    try {
      if (path === root && method === "GET") return json(res, 200, { libraries: store.libraries(url.searchParams.get("all") === "1") });
      if (path === root && method === "POST") {
        const body = z.object({ name: z.string(), requestId: z.string().uuid().optional() }).parse(await readBody(req));
        const result = store.submit(body.requestId, { name: body.name });
        return json(res, result.replayed ? 200 : 201, { id: result.id });
      }
      const receipt = path.match(/^\/api\/custombot\/knowledge\/receipts\/([\w-]+)$/);
      if (receipt && method === "GET") {
        const result = store.receipt(z.string().uuid().parse(receipt[1]));
        return json(res, result ? 200 : 404, result ?? { error: "尚未找到保存记录" });
      }
      const memory = path.match(/^\/api\/custombot\/knowledge\/memory\/([\w-]+)$/);
      if (memory) {
        const scope = `bot:${memory[1]}`;
        const owner = scopeOwner(scope);
        if (!owner) return json(res,404,{error:"助手不存在"});
        const body = method === "GET" ? undefined : await readBody(req, 2*1024*1024);
        if (owner !== scopeOwner(scope)) return json(res,409,{error:"助手已变更，请刷新后重试"});
        return json(res,200,manageMemory(store,memory[1]!,method,body));
      }
      const lifecycle = path.match(/^\/api\/custombot\/knowledge\/(libraries|documents)\/([\w-]+)\/manage$/);
      if (lifecycle && method === "POST") {
        const body=z.object({action:z.enum(["disable","enable","delete","restore","rename"]),name:z.string().optional()}).parse(await readBody(req));
        const table=lifecycle[1] as "libraries"|"documents";
        if(body.action === "rename") store.rename(table,lifecycle[2]!,body.name ?? "");
        else store.lifecycle(table,lifecycle[2]!,body.action);
        return json(res,200,{ok:true});
      }
      if (path === `${root}/bindings`) {
        const scope = url.searchParams.get("scope") ?? "";
        const owner = scopeOwner(scope);
        if (!owner) return json(res, 404, { error: "助手或项目不存在" });
        if (method === "GET") return json(res, 200, { ids: store.bound(scope) });
        if (method === "PUT") {
          const body = z.object({ ids: z.array(z.string().uuid()).max(100) }).parse(await readBody(req));
          if (owner !== scopeOwner(scope)) return json(res,409,{error:"助手或项目已变更，请刷新后重试"});
          store.bind(scope, body.ids);
          return json(res, 200, { ok: true });
        }
      }
      if (path === `${root}/search` && method === "GET") {
        const scope = url.searchParams.get("scope") ?? "";
        if (!scopeOwner(scope)) return json(res, 404, { error: "助手或项目不存在" });
        return json(res, 200, { hits: store.search(scope, (url.searchParams.get("q") ?? "").slice(0, 4000)) });
      }
      const doc = path.match(/^\/api\/custombot\/knowledge\/documents\/([\w-]+)$/);
      const localEditor = auth.kind === "loopback" && auth.trust !== "service" && !auth.companionDevice && auth.scopes.includes("admin");
      const draft = path.match(/^\/api\/custombot\/knowledge\/documents\/([\w-]+)\/draft$/);
      if (draft && method === "PUT") {
        if (!localEditor) return json(res, 403, { error: "仅本机所有者可编辑文档草稿" });
        const body = z.object({
          revision: z.string().uuid(), expectedRevision: z.string().uuid().nullable(),
          text: z.string().max(1024 * 1024).nullable(), original: z.string().max(512 * 1024).nullable(),
        }).parse(await readBody(req, 10 * 1024 * 1024));
        const result = store.writeDraft(draft[1]!, body);
        return json(res, result ? 200 : 404, result ?? { error: "资料不存在或已删除" });
      }
      const history = path.match(/^\/api\/custombot\/knowledge\/documents\/([\w-]+)\/history$/);
      const revision = path.match(/^\/api\/custombot\/knowledge\/documents\/([\w-]+)\/history\/([\w-]+)$/);
      if (revision && method === "GET") {
        const result = store.documentRevision(revision[1]!, revision[2]!);
        return json(res, result ? 200 : 404, result ?? { error: "修改记录不存在或资料已删除" });
      }
      if (history && method === "GET") return json(res, 200, { entries: store.documentHistory(history[1]!, url.searchParams.get("summary") === "1") });
      if (history && method === "POST") {
        const body = z.object({ revision: z.string().uuid(), expectedText: z.string() }).parse(await readBody(req, 8 * 1024 * 1024));
        return json(res, 200, store.revertDocument(history[1]!, body.revision, body.expectedText));
      }
      if (doc && method === "PUT") {
        const body = z.object({
          text: z.string(), expectedText: z.string(), draftRevision: z.string().uuid().optional(),
          publicationId: z.string().uuid().optional(),
        }).parse(await readBody(req, 8 * 1024 * 1024));
        if (body.draftRevision) {
          if (!localEditor) return json(res, 403, { error: "仅本机所有者可保存文档草稿" });
          const saved = store.publishDraft(doc[1]!, body.text, body.expectedText, body.draftRevision, body.publicationId);
          return json(res, saved ? 200 : 404, saved ?? { error: "资料不存在或已删除" });
        }
        return json(res, 200, store.updateDocument(doc[1]!, body.text, body.expectedText));
      }
      if (doc && method === "DELETE") { store.deleteDocument(doc[1]!); return json(res, 200, { ok: true }); }
      if (doc && method === "GET") {
        const result = url.searchParams.get("citation") === "1"
          ? store.citation(doc[1]!, url.searchParams.get("passage") ?? undefined)
          : localEditor && url.searchParams.get("editor") === "1" ? store.editorDocument(doc[1]!) : store.document(doc[1]!);
        return json(res, result ? 200 : 404, result ?? { error: "资料不存在或已删除" });
      }
      const graph = path.match(/^\/api\/custombot\/knowledge\/([\w-]+)\/graph$/);
      if (graph && method === "GET") {
        const data = await store.graph(graph[1]!);
        return json(res, data ? 200 : 404, data ?? { error: "资料库不存在或已删除" });
      }
      const library = path.match(/^\/api\/custombot\/knowledge\/([\w-]+)$/);
      if (library) {
        const id = library[1]!;
        if (!store.libraries(true).some(item => item.id === id)) return json(res, 404, { error: "资料库不存在" });
        if (method === "GET") return json(res, 200, { documents: store.documents(id, url.searchParams.get("all") === "1") });
        if (method === "DELETE") { store.remove(id); return json(res, 200, { ok: true }); }
        if (method === "POST") {
          // A manual continuation may carry both versions. Each 512 KiB of
          // UTF-8 can take up to six times as many bytes in escaped JSON.
          const body = z.object({
            name: z.string(), text: z.string(), overwrite: z.boolean().optional(),
            requestId: z.string().uuid().optional(),
            expectedVersion: z.string().regex(/^[0-9a-f]{64}$/).optional(),
            expectedDocument: z.object({ id:z.string().uuid(), text:z.string().max(512 * 1024) }).optional(),
          }).parse(await readBody(req, 8 * 1024 * 1024));
          const prior = body.expectedDocument;
          if ((prior && (!body.overwrite || body.expectedVersion)) || (body.overwrite && !body.expectedVersion && !prior)) {
            return json(res, 400, { error: "请确认当前版本后再覆盖" });
          }
          const result = store.submit(body.requestId, {
            libraryId: id, name: body.name, text: body.text,
            version: prior ? importVersion(prior.id, prior.text) : body.overwrite ? body.expectedVersion : undefined,
          });
          return json(res, result.replayed ? 200 : 201, { id: result.id });
        }
      }
      return json(res, 404, { error: "知识库操作不存在" });
    } catch (error) {
      if (error instanceof KnowledgeDraftConflict) return json(res, 409, {
        error: error.message, code: "knowledge_draft_changed",
      });
      if (error instanceof KnowledgeSubmissionConflict) return json(res, 409, {
        error: error.message, code: "knowledge_submission_changed",
      });
      if (error instanceof KnowledgeImportConflict) return json(res, 409, {
        error: error.message, code: error.version ? "knowledge_conflict" : "knowledge_changed",
        documentId: error.documentId, version: error.version,
      });
      return json(res, 400, { error: error instanceof Error ? error.message : "知识库操作失败" });
    }
  };
}
