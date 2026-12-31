import { offeredEffortLevels } from "../../shared/wire.ts";
import type { ModelSelection, ProviderInstance } from "../contracts.ts";

export function checkModelOffer(
  target: ProviderInstance | null, selection: ModelSelection, requireAvailableModel: boolean,
): { ok: true; selection: ModelSelection } | { ok: false; status: 400; error: string } {
  // Free-form model ids: custom engines accept ids outside their catalog, and some drivers learn the catalog only at turn start.
  if (requireAvailableModel) {
    if (!target) {
      return { ok: false, status: 400, error: `model instance "${selection.instanceId}" is unavailable` };
    }
    const offered =
      selection.model === target.models.default ||
      target.models.options.some((option) => option.id === selection.model);
    if (!offered) {
      return {
        ok: false,
        status: 400,
        error: `model "${selection.model}" is not offered by instance "${selection.instanceId}"`,
      };
    }
  }
  const allowed: readonly string[] = offeredEffortLevels(target, selection.model);
  if (target && selection.effort !== undefined && !allowed.includes(selection.effort)) {
    return { ok: false, status: 400, error: `effort "${selection.effort}" is not offered by this bot's engine` };
  }
  if (target && selection.variant !== undefined && !target.adapter.capabilities.modelVariants) {
    return { ok: false, status: 400, error: "model variants are not offered by this bot's engine" };
  }
  return { ok: true, selection };
}
