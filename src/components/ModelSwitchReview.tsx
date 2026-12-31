import { modelSwitchGuard } from "../../shared/model-switch-guard";
import { approvalModeFor, modelSwitchNeedsAsk } from "../../shared/approval-mode";
import { engineDisplayName } from "@/lib/engine-name";
import { t } from "@/lib/i18n";
import { modelLabel } from "@/lib/model-label";
import { variantSuffix } from "@/lib/simple-model-menu";
import type { Bot, InstanceInfo, ModelSelection } from "@/state/store";

function connectionLabel(instance: InstanceInfo | undefined, selection: ModelSelection) {
  if (!instance) return `${selection.instanceId} · ${selection.model}`;
  const account = instance.snapshot.account;
  const name = engineDisplayName(instance);
  const model = modelLabel(instance, selection.model) + variantSuffix(instance, selection.model, selection.variant);
  const identity = [account?.email, account?.organization ?? instance.managed?.organizationName].filter(Boolean).join(" · ");
  const endpoint = instance.claudeEndpoint?.baseUrl ?? instance.codexEndpoint?.baseUrl ?? instance.url;
  let origin = "";
  if (endpoint) {
    try {
      const url = new URL(endpoint);
      if (url.protocol === "https:" || url.protocol === "http:") origin = url.origin;
    } catch { /* A partial URL should not block the review. */ }
  }
  return [name, model, identity || (name !== instance.instanceId ? instance.instanceId : ""), origin].filter(Boolean).join(" · ");
}

function billingNotice(instance: InstanceInfo | undefined) {
  if (instance?.serverKind === "ollama") return t("model.connectionSwitch.billing");
  const snapshot = instance?.snapshot;
  if (snapshot?.billing === "metered" || snapshot?.account?.method === "api-key" || instance?.access === "api") {
    return t("model.connectionSwitch.api");
  }
  if (snapshot?.billing === "subscription" || snapshot?.chatgptPlan) return t("model.connectionSwitch.subscription");
  return t("model.connectionSwitch.billing");
}

/** A write must match the selected connection even when no account confirmation is necessary. */
export function modelWriteGuard(
  instances: InstanceInfo[], current: Bot, profile: Bot, selection: ModelSelection, updateBotDefault: boolean,
) {
  const revision = (id: string) => instances.find(item => item.instanceId === id)?.connectionRevision;
  return revision(selection.instanceId)
    ? { switchGuard: modelSwitchGuard(revision, current, profile, selection, updateBotDefault) }
    : {};
}

/** Permissions and connection identity are independent. A conversation can already be on the
 * chosen account while changing its assistant default still moves other conversations. */
export function reviewModelSwitch(
  instances: InstanceInfo[], current: Bot, profile: Bot, selection: ModelSelection, updateBotDefault: boolean,
) {
  const lookup = (selected: ModelSelection) => instances.find(item => item.instanceId === selected.instanceId);
  const destination = lookup(selection);
  const affected = updateBotDefault ? [current, profile] : [current];
  const crossConnection = affected.some(item => item.modelSelection.instanceId !== selection.instanceId);
  const ask = affected.some(item => modelSwitchNeedsAsk(approvalModeFor(item), lookup(item.modelSelection)?.driverKind, destination?.driverKind));
  if (!crossConnection && !ask) return null;
  const from = connectionLabel(lookup(current.modelSelection), current.modelSelection);
  const defaultFrom = updateBotDefault && current.modelSelection.instanceId !== profile.modelSelection.instanceId
    ? connectionLabel(lookup(profile.modelSelection), profile.modelSelection) : undefined;
  const to = connectionLabel(destination, selection);
  const billing = crossConnection ? billingNotice(destination) : undefined;
  // Refreshes can change an account or a default while the question is on screen.
  const { switchGuard } = modelWriteGuard(instances, current, profile, selection, updateBotDefault);
  const identity = JSON.stringify([switchGuard, destination?.url, destination?.claudeEndpoint?.baseUrl, destination?.codexEndpoint?.baseUrl,
    from, defaultFrom, to, billing, ask, destination?.driverKind,
    destination?.snapshot.authenticated, destination?.snapshot.state, destination?.policy?.reason,
    ...affected.map(item => [item.modelSelection.instanceId, item.modelSelection.model, approvalModeFor(item)])]);
  return { from, defaultFrom, to, billing, ask, identity, updateBotDefault, switchGuard };
}

export type SwitchReview = NonNullable<ReturnType<typeof reviewModelSwitch>>;

export function SwitchReviewBody({ review, stale }: { review: SwitchReview; stale: boolean }) {
  const { from, defaultFrom, to, billing, ask, updateBotDefault } = review;
  return (
    <span className="block max-h-[55vh] overflow-y-auto [overflow-wrap:anywhere]">
      <span className="block" data-switch-from>{t("model.providerSwitch.from", { current: from })}</span>
      {defaultFrom && <span className="block">{t("model.connectionSwitch.defaultFrom", { current: defaultFrom })}</span>}
      <span className="mt-1 block font-medium text-ink" data-switch-to>{t("model.connectionSwitch.to", { model: to })}</span>
      {billing && <span className="mt-2 block" data-switch-billing>{billing}</span>}
      <span className="mt-2 block" data-switch-scope>
        {ask ? t(updateBotDefault ? "model.providerSwitch.botBody" : "model.providerSwitch.threadBody", { model: to })
          : t(updateBotDefault ? "model.connectionSwitch.bot" : "model.connectionSwitch.thread")}
      </span>
      {stale && <span role="alert" className="mt-2 block text-danger">{t("model.connectionSwitch.stale")}</span>}
    </span>
  );
}
