import { t } from "@/lib/i18n";
import { api } from "./api";
import { sameJson } from "./same-json";
import type { InstanceInfo } from "./store";
import type { StoreSource } from "./store-context";

export function createInstanceRefresh(store: Pick<StoreSource, "getState" | "dispatch">) {
  const probes = new Map<string, Promise<void>>();
  const pending = new Map<string, symbol>();
  const updated = new Map<string, number>();
  let revision = 0;
  let appliedSnapshot = 0;

  // A status read may finish after another read or an individual model refresh.
  function beginSnapshot() {
    const started = ++revision;
    return (instances: InstanceInfo[]) => {
      if (started < appliedSnapshot) return;
      if (!Array.isArray(instances)) throw new Error(t("engineSetup.invalidStatus"));
      appliedSnapshot = started;
      const current = store.getState().instances;
      const next = instances.map((entry) => {
        if ((updated.get(entry.instanceId) ?? 0) <= started) return entry;
        return current.find((item) => item.instanceId === entry.instanceId) ?? entry;
      });
      const ids = new Set(next.map((entry) => entry.instanceId));
      for (const id of updated.keys()) if (!ids.has(id)) updated.delete(id);
      for (const id of pending.keys()) if (!ids.has(id)) pending.delete(id);
      if (!sameJson(current, next)) store.dispatch({ type: "instances", instances: next });
    };
  }

  const refreshInstances: StoreSource["refreshInstances"] = async (options) => {
    const path = options?.cached ? "/api/instances" : "/api/instances?fresh=1";
    let probe = probes.get(path);
    if (!probe) {
      const apply = beginSnapshot();
      probe = api(path, { timeoutMs: 120_000 }).then(({ instances }) => apply(instances));
      probes.set(path, probe);
    }
    try {
      await probe;
    } catch (error) {
      if (options?.reportErrors) throw error;
    } finally {
      if (probes.get(path) === probe) probes.delete(path);
    }
  };

  const refreshModels: StoreSource["refreshModels"] = async (instanceId) => {
    const request = Symbol();
    const wasListed = store.getState().instances.some((item) => item.instanceId === instanceId);
    pending.set(instanceId, request);
    const obsolete = () => pending.get(instanceId) !== request ||
      (wasListed && !store.getState().instances.some((item) => item.instanceId === instanceId));
    try {
      const { instances } = await api(`/api/instances/${encodeURIComponent(instanceId)}/refresh-models`, { method: "POST" });
      if (obsolete()) return "superseded";
      // The endpoint returns all providers, but only the requested one was refreshed.
      const entry: InstanceInfo | undefined = Array.isArray(instances) ? instances.find((item) => item?.instanceId === instanceId) : undefined;
      if (!Array.isArray(entry?.models?.options)) throw new Error(t("engineSetup.invalidStatus"));
      const current = store.getState().instances;
      const index = current.findIndex((item) => item.instanceId === instanceId);
      const next = [...current];
      if (index < 0) next.push(entry);
      else next[index] = entry;
      updated.set(instanceId, ++revision);
      store.dispatch({ type: "instances", instances: next });
    } catch (error) {
      if (obsolete()) return "superseded";
      throw error;
    } finally {
      if (pending.get(instanceId) === request) pending.delete(instanceId);
    }
  };
  return { refreshModels, refreshInstances, beginSnapshot };
}
