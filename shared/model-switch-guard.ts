import { approvalModeFor } from "./approval-mode.ts";

interface Selection {
  instanceId: string;
  model: string;
  effort?: string;
  variant?: string;
}
type Source = Parameters<typeof approvalModeFor>[0] & { modelSelection: Selection };

/** Same precondition on the picker and the host. Only the connections under review
 * matter. Opaque revisions identify their configuration without sharing secrets. */
export function modelSwitchGuard(
  revision: (id: string) => string | undefined, current: Source, profile: Source,
  selection: Selection, updateDefault: boolean,
): string {
  const key = (s: Selection) => [s.instanceId, s.model, s.effort, s.variant, revision(s.instanceId)];
  const source = (bot: Source) => [key(bot.modelSelection), approvalModeFor(bot)];
  return JSON.stringify([source(current), updateDefault ? source(profile) : null, key(selection)]);
}
