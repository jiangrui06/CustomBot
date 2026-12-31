import {it,expect} from 'vitest';import {createServer} from 'node:http';import {mkdtempSync,rmSync} from 'node:fs';import {join} from 'node:path';import {tmpdir} from 'node:os';import {KnowledgeStore} from '../knowledge.ts';import {createKnowledgeRoutes} from './knowledge.ts';import {dispatchRoutes} from './table.ts';import {json,readBody} from '../harness/http.ts';
it('serves lifecycle APIs with owner checks and rejects unknown assistant scope',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'knowledge-api-')),store=new KnowledgeStore(join(dir,'db'));
 let allowed=true;const owner={};const route=createKnowledgeRoutes(store,auth=>allowed && auth.kind==='loopback',scope=>scope==='bot:known'?owner:null);
 const server=createServer(async(req,res)=>{const url=new URL(req.url!,'http://localhost');await dispatchRoutes([route],{req,res,url,path:url.pathname,method:req.method!,auth:{kind:'loopback',scopes:['admin']},json,readBody});});
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const root=`http://127.0.0.1:${(server.address() as {port:number}).port}/api/custombot/knowledge`;
 const call=async(path:string,body?:unknown,method=body?'POST':'GET')=>fetch(root+path,{method,headers:{'content-type':'application/json'},...(body && method !== 'GET' && method !== 'HEAD' ? {body:JSON.stringify(body)} : {})});
 try{const {id:lib}=await(await call('',{name:'资料'})).json() as {id:string};const {id}=await(await call('/'+lib,{name:'测试.md',text:'实际中文内容'})).json() as {id:string};expect(await (await call('/'+lib+'/graph')).json()).toEqual({nodes:[{id,name:'测试.md'}],links:[]});
 allowed=false;
 expect((await call('/'+lib+'/graph')).status).toBe(403);
 allowed=true;
 expect((await call('/missing/graph')).status).toBe(404);
 expect((await call('/documents/'+id+'/manage',{action:'disable'})).status).toBe(200);await call('/documents/'+id,undefined,'DELETE');expect((await call('/documents/'+id)).status).toBe(404);expect((await(await call('/'+lib+'?all=1')).json() as {documents:unknown[]}).documents).toHaveLength(1);await call('/documents/'+id+'/manage',{action:'restore'});expect((await call('/documents/'+id)).status).toBe(200);expect((await call('/memory/missing')).status).toBe(404);expect((await call('/libraries/'+lib+'/manage',{action:'erase'})).status).toBe(400);allowed=false;expect((await call('')).status).toBe(403);
 }finally{await new Promise<void>(r=>server.close(()=>r()));store.close();rmSync(dir,{recursive:true,force:true});}
});
it("rejects in-flight writes when a restored id belongs to a different bot", async () => {
  const dir = mkdtempSync(join(tmpdir(), "knowledge-recreate-"));
  const store = new KnowledgeStore(join(dir, "db"));
  let owner = {};
  const route = createKnowledgeRoutes(store, () => true, () => owner);
  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, "http://localhost");
    await dispatchRoutes([route], {
      req, res, url, path: url.pathname, method: req.method!, auth: { kind: "loopback", scopes: ["admin"] }, json,
      readBody: async (...args) => {
        const body = await readBody(...args);
        owner = {};
        return body;
      },
    });
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const root = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/custombot/knowledge`;
  try {
    const library = store.create("资料");
    const binding = await fetch(root + "/bindings?scope=bot:known", { method: "PUT", body: JSON.stringify({ ids: [library] }) });
    expect(binding.status).toBe(409);
    expect(store.bound("bot:known")).toEqual([]);
    const memory = await fetch(root + "/memory/known", { method: "POST", body: JSON.stringify({ action: "delete" }) });
    expect(memory.status).toBe(409);
    expect(store.archives("known")).toEqual([]);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it("protects imports by default, guards overwrites by observed version and never recreates a deleted target", async () => {
  const dir = mkdtempSync(join(tmpdir(), "knowledge-import-"));
  const store = new KnowledgeStore(join(dir, "db"));
  const route = createKnowledgeRoutes(store, () => true, () => undefined);
  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, "http://localhost");
    await dispatchRoutes([route], { req, res, url, path: url.pathname, method: req.method!, auth: { kind: "loopback", scopes: ["admin"] }, json, readBody });
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const lib = store.create("A"), other = store.create("B");
    const root = "http://127.0.0.1:" + (server.address() as {port:number}).port + "/api/custombot/knowledge/";
    const write = (text: string, options = {}, library = lib) => fetch(root + library, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "guide.md", text, ...options }),
    });
    const first = await write("original");
    const { id } = await first.json() as {id:string};
    expect(first.status).toBe(201);
    const collision = await write("replacement");
    expect(collision.status).toBe(409);
    const conflict = await collision.json() as { code: string; version: string; documentId:string };
    expect(conflict).toMatchObject({ code: "knowledge_conflict", documentId: id });
    expect(conflict.version).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(conflict)).not.toContain("original");
    expect(store.document(id)?.text).toBe("original");
    expect((await write("no token", { overwrite: true })).status).toBe(400);
    const change = { overwrite: true, expectedVersion: conflict.version };
    const secondId = store.import(other, "guide.md", "original");
    expect((await write("wrong library", change, other)).status).toBe(409);
    expect(store.document(secondId)?.text).toBe("original");
    const continuation = { overwrite: true, expectedDocument: { id: secondId, text: "original" } };
    expect((await write("ambiguous", { ...change, ...continuation })).status).toBe(400);
    expect((await write("wrong target", continuation)).status).toBe(409);
    expect((await write("continued", continuation, other)).status).toBe(201);
    expect((await write("old response", continuation, other)).status).toBe(409);
    expect(store.document(secondId)?.text).toBe("continued");
    expect(store.documentHistory(secondId)).toHaveLength(1);
    const competing = await Promise.all(["A", "B"].map(text => write(text, change)));
    expect(competing.map(item => item.status).sort()).toEqual([201, 409]);
    expect(store.documentHistory(id)).toHaveLength(1);
    expect((await store.graph(lib))?.nodes.map(n => n.id)).toEqual([id]);
    const updated = await write("after edit");
    const { version } = await updated.json() as { version: string };
    store.deleteDocument(id);
    expect((await write("deleted", { overwrite: true, expectedVersion: version })).status).toBe(409);
    expect(store.documents(lib)).toHaveLength(0);
    const fresh = store.import(lib, "guide.md", "original");
    expect((await write("stale", change)).status).toBe(409);
    expect(store.document(fresh)?.text).toBe("original");
    expect((await write("\t".repeat(512 * 1024 - 1) + "a", { name: "max.txt" })).status).toBe(201);
    expect((await write("1".repeat(512 * 1024 + 1), { name: "large.txt" })).status).toBe(400);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it("commits each knowledge request once, even across restarts and missing replies", async () => {
  const dir = mkdtempSync(join(tmpdir(), "knowledge-submit-"));
  const db = join(dir,"db");
  let store = new KnowledgeStore(db);
  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, "http://localhost");
    const route = createKnowledgeRoutes(store, () => true, () => undefined);
    await dispatchRoutes([route], { req, res, url, path: url.pathname, method: req.method!, auth: { kind: "loopback", scopes: ["admin"] }, json, readBody });
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const root = "http://127.0.0.1:" + (server.address() as {port:number}).port + "/api/custombot/knowledge";
    const send = (suffix: string, body: object) => fetch(root+suffix, {
      method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(body),
    });
    const requestId = crypto.randomUUID();
    const create = {name:"测试资料",requestId};
    const first = await send("",create);
    expect(first.status).toBe(201);
    const {id} = await first.json() as {id:string};
    store.close();
    store = new KnowledgeStore(db);
    const replay = await send("",create);
    expect(replay.status).toBe(200);
    expect(await replay.json()).toMatchObject({id});
    expect(store.libraries()).toHaveLength(1);
    expect((await send("",{...create,name:"different"})).status).toBe(409);
    expect((await send("",{...create,requestId:"invalid"})).status).toBe(400);
    const other = await send("",{...create,requestId:crypto.randomUUID()});
    const otherId = (await other.json() as {id:string}).id;
    expect(otherId).not.toBe(id);
    expect(store.libraries()).toHaveLength(2);
    const path = "/" + id;
    const file = { requestId:crypto.randomUUID(), name:"copy.md", text:"version 1" };
    const pair = await Promise.all([send(path,file),send(path,file)]);
    expect(pair.map(r => r.status).sort()).toEqual([200,201]);
    const {id:doc} = await pair[0].json() as {id:string};
    const retry = await pair[1].json() as {id:string};
    expect(retry.id).toBe(doc);
    expect((await send(path,{...file,text:"changed"})).status).toBe(409);
    expect((await send("/"+otherId,file)).status).toBe(409);
    expect((await send(path,{...file,requestId})).status).toBe(409);
    const conflict = await send(path,{...file,requestId:crypto.randomUUID()});
    expect(conflict.status).toBe(409);
    const overwrite = { ...file, requestId:crypto.randomUUID(), text:"version 2", overwrite:true, expectedVersion:(await conflict.json() as {version:string}).version };
    expect((await send(path,overwrite)).status).toBe(201);
    store.close();
    store = new KnowledgeStore(db);
    const receipt = await fetch(root + "/receipts/" + overwrite.requestId);
    expect(await receipt.json()).toEqual({id:doc,libraryId:id});
    expect((await send(path,overwrite)).status).toBe(200);
    expect(store.documentHistory(doc)).toHaveLength(1);
    store.updateDocument(doc,"version 3","version 2");
    expect((await send(path,overwrite)).status).toBe(200);
    expect(store.document(doc)?.text).toBe("version 3");
    expect((await send(path,{...overwrite,requestId:crypto.randomUUID()})).status).toBe(409);
    expect(store.documentHistory(doc)).toHaveLength(2);
    store.remove(id);
    expect((await send("",create)).status).toBe(409);
    expect(store.libraries(true)).toHaveLength(2);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    store.close();
    rmSync(dir,{recursive:true,force:true});
  }
});

it("rolls back the library, import, indexes and history together if persisting its receipt fails", async () => {
  const dir = mkdtempSync(join(tmpdir(),"knowledge-atomic-"));
  const db = join(dir,"db");
  const store = new KnowledgeStore(db);
  const { DatabaseSync } = await import("node:sqlite");
  const observer = new DatabaseSync(db);
  try {
    const libraryId = store.create("library");
    const doc = store.import(libraryId, "before.md", "first");
    const version = (() => {
      try { store.import(libraryId, "before.md", "second"); }
      catch (e) { return (e as {version?:string}).version; }
    })();
    expect(version).toBeTruthy();
    const change = {libraryId,name:"before.md",text:"second",version};
    const requestId = crypto.randomUUID();
    observer.exec("CREATE TRIGGER no_receipt BEFORE INSERT ON knowledge_receipts BEGIN SELECT RAISE(ABORT, 'receipt unavailable'); END");
    expect(() => store.submit(requestId,{name:"rejected"})).toThrow("receipt unavailable");
    expect(store.libraries()).toHaveLength(1);
    expect(() => store.submit(requestId,change)).toThrow("receipt unavailable");
    expect(store.document(doc)?.text).toBe("first");
    expect(store.documentHistory(doc)).toHaveLength(0);
    expect(store.receipt(requestId)).toBeUndefined();
    expect(() => store.submit(requestId,{libraryId,name:"new.md",text:"[[before]]"})).toThrow("receipt unavailable");
    expect((await store.graph(libraryId))?.nodes.map(n => n.id)).toEqual([doc]);
    observer.exec("DROP TRIGGER no_receipt");
    expect(store.submit(requestId, change)).toEqual({id:doc,replayed:false});
    expect(store.submit(requestId, change)).toEqual({id:doc,replayed:true});
    expect(store.documentHistory(doc)).toHaveLength(1);
  } finally {
    observer.close();
    store.close();
    rmSync(dir,{recursive:true,force:true});
  }
});

it("restores only local owner's drafts after restart and rejects stale save, cancel and draft updates", async () => {
  const dir = mkdtempSync(join(tmpdir(),"knowledge-drafts-"));
  const file = join(dir,"db");
  let store = new KnowledgeStore(file);
  let local = true;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, "http://localhost");
    const route = createKnowledgeRoutes(store, () => true, () => undefined);
    const auth = local ? {kind:"loopback" as const, scopes:["admin" as const]} :
      {kind:"loopback" as const, scopes:["admin" as const], companionDevice:"remote"};
    await dispatchRoutes([route], {req,res,url,path:url.pathname,method:req.method!,auth,json,readBody});
  });
  await new Promise<void>(resolve => server.listen(0,"127.0.0.1",resolve));
  try {
    const lib = store.create("one"), other = store.create("two");
    const id = store.import(lib,"same.md","published"), second = store.import(other,"same.md","separate");
    store.bind("bot:qa",[lib]);
    const root = "http://127.0.0.1:"+(server.address() as {port:number}).port+"/api/custombot/knowledge/documents/";
    const send = (body:object,path="/draft") => fetch(root+id+path,{method:"PUT",body:JSON.stringify(body)});
    const editor = async (idToRead=id) => await (await fetch(root+idToRead+"?editor=1")).json() as {text:string; draft?:{revision:string|null;text:string|null;original:string|null}};
    const r1=crypto.randomUUID(),r2=crypto.randomUUID();
    const first = {revision:r1, expectedRevision:null, text:"PRIVATE_NEVER_PUBLISH", original:"published"};
    expect((await send(first)).status).toBe(200);
    expect((await send(first)).status).toBe(200);
    expect((await send({...first,text:"different"})).status).toBe(409);
    store.close();
    store = new KnowledgeStore(file);
    expect((await editor()).draft).toEqual({revision:r1,text:first.text,original:"published"});
    expect(await (await fetch(root+id)).text()).not.toContain(first.text);
    expect((await editor(second)).draft?.text).toBeNull();
    expect(store.search("bot:qa","PRIVATE_NEVER_PUBLISH")).toEqual([]);
    expect(store.documentHistory(id)).toHaveLength(0);
    expect(store.document(id)?.text).toBe("published");
    local=false;
    expect((await editor()).draft).toBeUndefined();
    expect((await send(first)).status).toBe(403);
    expect((await send({draftRevision:r1,text:first.text,expectedText:"published"},"")).status).toBe(403);
    local=true;
    const next = {revision:r2, expectedRevision:r1, text:"latest draft", original:"published"};
    expect((await send(next)).status).toBe(200);
    const cancel = {revision:crypto.randomUUID(),expectedRevision:r1,text:null,original:null};
    expect((await send(cancel)).status).toBe(409);
    expect((await send(first)).status).toBe(409);
    expect((await send({draftRevision:r1,text:first.text,expectedText:"published"},"")).status).toBe(409);
    expect((await editor()).draft?.text).toBe(next.text);
    store.deleteDocument(id);
    expect((await fetch(root+id+"?editor=1")).status).toBe(404);
    expect((await send(next)).status).toBe(404);
    store.lifecycle("documents",id,"restore");
    store.remove(lib);
    expect((await fetch(root+id+"?editor=1")).status).toBe(404);
    expect((await send(next)).status).toBe(404);
    store.lifecycle("libraries",lib,"restore");
    expect((await editor()).draft?.text).toBe(next.text);
    const publicationId = crypto.randomUUID();
    const publish = {draftRevision:r2, publicationId, text:next.text, expectedText:"published"};
    expect((await send({...publish,publicationId:r2},"")).status).toBe(409);
    expect((await editor()).draft?.text).toBe(next.text);
    expect((await send(publish,"")).status).toBe(200);
    expect(store.document(id)?.text).toBe(next.text);
    store.close();
    store = new KnowledgeStore(file);
    const cleared=(await editor()).draft!;
    expect(cleared.revision).toBe(publicationId);
    expect((await send(publish,"")).status).toBe(409);
    expect(store.documentHistory(id)).toHaveLength(1);
    expect(cleared.text).toBeNull();
    expect(cleared.original).toBeNull();
    expect((await send(first)).status).toBe(409);
    const another={...first,revision:crypto.randomUUID(),expectedRevision:cleared.revision,original:next.text};
    expect((await send(another)).status).toBe(200);
    store.updateDocument(id,"external edit",next.text);
    expect((await send({draftRevision:another.revision,text:another.text,expectedText:next.text},"")).status).toBe(400);
    expect((await editor()).draft?.text).toBe(another.text);
    expect((await send({...cancel,expectedRevision:another.revision})).status).toBe(200);
    expect((await editor()).draft?.text).toBeNull();
    expect(store.document(id)?.text).toBe("external edit");
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    store.close();
    rmSync(dir,{recursive:true,force:true});
  }
});
