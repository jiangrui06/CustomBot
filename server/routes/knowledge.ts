import { z } from "zod";
import { KnowledgeStore } from "../knowledge.ts";
import { manageMemory } from "../managed-memory.ts";
import { PASS, type RouteHandler } from "./table.ts";

export function createKnowledgeRoutes(store: KnowledgeStore, allowed: (auth: Parameters<RouteHandler>[0]["auth"]) => boolean, scopeExists: (scope: string) => boolean): RouteHandler {
  return async ({ path, method, req, res, url, auth, json, readBody }) => {
    const root = "/api/custombot/knowledge";
    if (!path.startsWith(root)) return PASS;
    if (!allowed(auth)) return json(res, 403, { error: "只有本地工作空间拥有者可以管理知识库" });
    try {
      if (path === root && method === "GET") return json(res, 200, { libraries: store.libraries(url.searchParams.get("all") === "1") });
      if (path === root && method === "POST") {
        const body = z.object({ name: z.string() }).parse(await readBody(req));
        return json(res, 201, { id: store.create(body.name) });
      }
      const memory = path.match(/^\/api\/custombot\/knowledge\/memory\/([\w-]+)$/);
      if (memory) {
        if (!scopeExists(`bot:${memory[1]}`)) return json(res,404,{error:"助手不存在"});
        return json(res,200,manageMemory(store,memory[1]!,method,method === "GET" ? undefined : await readBody(req, 2*1024*1024)));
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
        if (!scopeExists(scope)) return json(res, 404, { error: "助手或项目不存在" });
        if (method === "GET") return json(res, 200, { ids: store.bound(scope) });
        if (method === "PUT") { const body = z.object({ ids: z.array(z.string().uuid()).max(100) }).parse(await readBody(req)); store.bind(scope, body.ids); return json(res, 200, { ok: true }); }
      }
      if (path === `${root}/search` && method === "GET") {
        const scope = url.searchParams.get("scope") ?? "";
        if (!scopeExists(scope)) return json(res, 404, { error: "助手或项目不存在" });
        return json(res, 200, { hits: store.search(scope, (url.searchParams.get("q") ?? "").slice(0, 4000)) });
      }
      const doc = path.match(/^\/api\/custombot\/knowledge\/documents\/([\w-]+)$/);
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
        const body = z.object({ text: z.string(), expectedText: z.string() }).parse(await readBody(req, 8 * 1024 * 1024));
        return json(res, 200, store.updateDocument(doc[1]!, body.text, body.expectedText));
      }
      if (doc && method === "DELETE") { store.deleteDocument(doc[1]!); return json(res, 200, { ok: true }); }
      if (doc && method === "GET") { const result = store.document(doc[1]!); return json(res, result ? 200 : 404, result ?? { error: "资料不存在或已删除" }); }
      const library = path.match(/^\/api\/custombot\/knowledge\/([\w-]+)$/);
      if (library) {
        const id = library[1]!;
        if (!store.libraries(true).some(item => item.id === id)) return json(res, 404, { error: "资料库不存在" });
        if (method === "GET") return json(res, 200, { documents: store.documents(id, url.searchParams.get("all") === "1") });
        if (method === "DELETE") { store.remove(id); return json(res, 200, { ok: true }); }
        if (method === "POST") { const body = z.object({ name: z.string(), text: z.string(), overwrite:z.boolean().optional() }).parse(await readBody(req)); return json(res, 201, { id: store.import(id, body.name, body.text, body.overwrite) }); }
      }
      return json(res, 404, { error: "知识库操作不存在" });
    } catch (error) { return json(res, 400, { error: error instanceof Error ? error.message : "知识库操作失败" }); }
  };
}
