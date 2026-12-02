import { z } from "zod";
import { KnowledgeStore } from "./knowledge.ts";
import { memoryOverview, readMemoryDoc, parseMemoryPath, hashMemoryText } from "./memory-store.ts";
import { journalMemoryWrite, journalMemoryDelete } from "./memory-journal.ts";

// Manage actual upstream memory files, not a second retrieval/memory system.
export function manageMemory(store: KnowledgeStore, bot: string, method: string, input?: unknown) {
  const overview = memoryOverview(bot);
  if (method === "GET") {
    const paths = ["MEMORY.md", ...overview.topics.map(x=>x.path), ...overview.logs.map(x=>x.path)];
    return { files: paths.map(path=>({...readMemoryDoc(bot,path),state:"active",id:path})).filter(x=>x.exists && x.text.trim()), archives:store.archives(bot) };
  }
  const body=z.object({action:z.enum(["save","disable","delete","restore","trash"]),path:z.string().optional(),id:z.string().optional(),text:z.string().max(512*1024).optional(),expectedHash:z.string().optional()}).parse(input);
  if (body.action === "restore" || body.action === "trash") {
    const row=store.archives(bot).find(x=>x.id===body.id);
    if (!row) throw new Error("记录不存在或已恢复");
    if (body.action === "trash") { store.trashArchive(bot,String(row.id)); return {ok:true}; }
    const current=readMemoryDoc(bot,String(row.path));
    if (current.exists && (row.path !== "MEMORY.md" || current.text !== "")) throw new Error("原位置已有新记忆，恢复已停止，避免覆盖。请先保存或调整现有记忆。");
    journalMemoryWrite(bot,String(row.path),String(row.text),{actor:"person",via:"restore",expectedHash:current.hash});
    store.removeArchive(String(row.id));
    return {ok:true};
  }
  const path=body.path ?? "";
  if(parseMemoryPath(path).kind === "thread") throw new Error("会话运行记录不属于可管理的长期记忆");
  const current=readMemoryDoc(bot,path);
  if(body.expectedHash !== current.hash) throw new Error("记忆已发生变化，请刷新后再操作");
  if(body.action === "save") {
    if(body.text === undefined || !body.text.trim()) throw new Error("记忆内容不能为空");
    journalMemoryWrite(bot,path,body.text,{actor:"person",via:"ui",expectedHash:body.expectedHash});
  } else {
    if(!current.exists) throw new Error("记忆不存在");
    // Commit recoverable data before touching files. A crash can leave a duplicate
    // archive; restore refuses to overwrite the still-existing source.
    store.archive(bot,path,current.text,body.action === "disable" ? "disabled":"deleted");
    if(path === "MEMORY.md") journalMemoryWrite(bot,path,"",{actor:"person",via:"ui",expectedHash:current.hash});
    else journalMemoryDelete(bot,path,{actor:"person",via:"ui"});
  }
  return {ok:true};
}

export const emptyMemoryHash = hashMemoryText("");
