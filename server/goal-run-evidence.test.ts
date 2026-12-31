import {expect,it} from "vitest";
import {goalRunEvidence} from "./goal-run-evidence.ts";
import type {Message} from "./store.ts";
it("attributes only exact turns, deduplicates messages and never promotes model claims to test success",()=>{
 const messages:Message[]=[{id:"tool",role:"bot",kind:"activity",at:1,turnId:"one",tool:{name:"test command",ok:false,output:"1 test failed"}},
 {id:"claim",role:"bot",kind:"text",at:2,turnId:"one",text:"All tests passed"},
 {id:"other",role:"bot",kind:"activity",at:2,turnId:"other",tool:{name:"unrelated",ok:true}},
 {id:"file",role:"bot",kind:"text",at:2,sentInTurn:"one",attachments:[{kind:"file",path:"/api/attachments/test",mime:"text/plain",name:"result.txt"}]}];
 const result=goalRunEvidence([...messages,messages[0]], [{turnId:"one",member:"Worker",outcome:"failed"}]);
 expect(result.tools).toEqual([{messageId:"tool",name:"test command",ok:false,output:"1 test failed"}]);
 expect(result.files).toEqual([{messageId:"file",name:"result.txt"}]);expect(result.truncated).toBe(false);
 expect(goalRunEvidence(messages,[]).tools).toEqual([]);
});
it("bounds long logs and declares omitted evidence",()=>{
 const messages=Array.from({length:25},(_,i)=>({id:String(i),role:"bot",kind:"activity",at:i,turnId:"one",tool:{name:"step",output:"x".repeat(3000)}})) as Message[];
 const result=goalRunEvidence(messages,[{turnId:"one",member:"Worker"}]);expect(result.tools).toHaveLength(20);expect(result.tools[0].output).toHaveLength(2000);expect(result.truncated).toBe(true);
});

it.each([1, 20, 25])("keeps the full failure count and source ids for %i early failures before a long successful tail", (count) => {
 const rows = Array.from({length: count + 21}, (_, i): Message => ({
  id: String(i), role: "bot", kind: "activity", at: i, turnId: "own", tool: {name: "test", ok: i >= count},
 }));
 const result = goalRunEvidence([...rows, rows[0], {...rows[0], id: "foreign", turnId: "other"}], [{turnId: "own", member: "Worker"}]);
 expect(result.failedToolCount).toBe(count);
 expect(result.tools).toHaveLength(20);
 expect(result.tools.filter(tool => tool.ok === false)).toHaveLength(Math.min(20, count));
 expect(result.tools[0].messageId).toBe(String(Math.max(0, count - 20)));
 expect(result.truncated).toBe(true);
});
