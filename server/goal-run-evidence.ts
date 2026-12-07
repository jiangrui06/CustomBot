import type { Message } from "./store.ts";
import type { GroupGoalRunCardData } from "../shared/group-goal-run.ts";
import { redactSecretsInText } from "../shared/redact.ts";

type Turn = NonNullable<GroupGoalRunCardData["evidence"]>["turns"][number];
/** Only exact turn identity is evidence. A model's summary and adjacent messages are not. */
export function goalRunEvidence(messages: readonly Message[], turns: readonly Turn[]): NonNullable<GroupGoalRunCardData["evidence"]> {
 const ids=new Set(turns.map(turn=>turn.turnId));const seen=new Set<string>();
 const tools: NonNullable<GroupGoalRunCardData["evidence"]>["tools"]=[], files:NonNullable<GroupGoalRunCardData["evidence"]>["files"]=[];
 for(const message of messages){
  if(message.role!=="bot" || !ids.has(message.turnId ?? message.sentInTurn ?? "") || seen.has(message.id))continue;
  seen.add(message.id);
  if(message.tool)tools.push({messageId:message.id,name:redactSecretsInText(message.tool.name).slice(0,180),ok:message.tool.ok,output:message.tool.output ? redactSecretsInText(message.tool.output).slice(0,2000) : undefined});
  for(const attachment of message.attachments ?? [])if(attachment.kind==="file")files.push({messageId:message.id,name:redactSecretsInText(attachment.name).slice(0,240)});
 }
 return {tools:tools.slice(-20),files:files.slice(-20),turns:turns.slice(-20).map(turn=>({...turn})),truncated:tools.length>20 || files.length>20 || turns.length>20};
}
