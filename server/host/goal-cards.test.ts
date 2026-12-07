import {it,expect,vi} from "vitest";
import {createGoalCards} from "./goal-cards.ts";
it("refreshes tool evidence and outcome without changing the progress text",()=>{
 const messages:any[]=[];let patches=0;
 const store={appendMessage:(_id:string,m:any)=>{const row={id:"card",...m};messages.push(row);return row},messagesFor:()=>messages,patchMessage:(_thread:string,id:string,patch:any)=>{patches++;Object.assign(messages.find(m=>m.id===id),patch)},bot:()=>undefined};
 const cards=createGoalCards({store:store as any,routines:()=>null,notify:()=>{},routineSourceOwner:()=>null,routineSourceThread:()=>null});
 const run=cards.start("fixture",{id:"bot",name:"Worker",color:"blue"},"goal","run");run.evidenceTurns=[{turnId:"turn",member:"Worker"}];cards.progress("fixture",run,"working");const count=patches;
 messages.push({id:"tool",at:1,role:"bot",kind:"activity",turnId:"turn",tool:{name:"test",ok:true,output:"one pass"}});
 cards.progress("fixture",run,"working");expect(patches).toBe(count+1);expect(messages[0].goalRun.evidence.tools).toHaveLength(1);run.evidenceTurns[0].outcome="settled";cards.progress("fixture",run,"working");expect(messages[0].goalRun.evidence.turns[0].outcome).toBe("settled");
 vi.useFakeTimers();try{const before=patches;messages[1].tool.output="two passes";cards.observeEvidence("fixture",run,messages[1]);cards.observeEvidence("fixture",run,messages[1]);expect(patches).toBe(before);vi.advanceTimersByTime(250);expect(patches).toBe(before+1);expect(messages[0].goalRun.evidence.tools[0].output).toBe("two passes");}finally{vi.useRealTimers();}
 cards.finish("fixture",run,"completed","done",()=>true);expect(messages[0].goalRun.evidence.tools).toHaveLength(1);
});
