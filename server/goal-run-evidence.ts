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
  if(message.tool)tools.push({
    messageId:message.id, name:redactSecretsInText(message.tool.name).slice(0,180), ok:message.tool.ok,
    ...(message.tool.input ? {input:redactSecretsInText(message.tool.input).slice(0, 500)} : {}),
    output:message.tool.output ? redactSecretsInText(message.tool.output).slice(0,2000) : undefined,
  });
  for(const attachment of message.attachments ?? [])if(attachment.kind==="file")files.push({messageId:message.id,name:redactSecretsInText(attachment.name).slice(0,240)});
 }
 // Keep the counts independent of the presentation limit. Reserve room for
 // failures first, then fill with recent calls in the original timeline order.
 const limit = 20;
 const failed = tools.filter(tool => tool.ok === false);
 const keep = new Set(failed.slice(-limit));
 for (let i = tools.length - 1; i >= 0 && keep.size < limit; i--) keep.add(tools[i]);
 return {
  tools: tools.filter(tool => keep.has(tool)),
  ...(failed.length ? { failedToolCount: failed.length } : {}),
  files: files.slice(-limit),
  turns: turns.slice(-limit).map(turn => ({ ...turn })),
  truncated: tools.length > limit || files.length > limit || turns.length > limit,
 };
}
