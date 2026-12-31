import { t } from "@/lib/i18n";
import { needsApiKey } from "@/lib/engine-rail";
import { api, ApiError } from "./api";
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
    const initial = new Map(store.getState().instances.map(item => [item.instanceId, item.connectionRevision]));
    return (instances: InstanceInfo[]) => {
      if (started < appliedSnapshot) return;
      if (!Array.isArray(instances)) throw new Error(t("engineSetup.invalidStatus"));
      appliedSnapshot = started;
      const current = store.getState().instances;
      // Settings can publish a replacement directly while a whole-list read is away.
      // Preserve that write (including additions and deletions) without freezing other providers.
      const live = new Map(current.map(item => [item.instanceId, item]));
      const next = instances.flatMap(entry => {
        const id = entry.instanceId;
        const now = live.get(id);
        if (!now && initial.has(id)) return [];
        // A newer catalog beats a delayed status read only for the same connection.
        const newerList = (updated.get(id) ?? 0) > started && now?.connectionRevision === entry.connectionRevision;
        if (now && (initial.get(id) !== now.connectionRevision || newerList)) return [now];
        return [entry];
      });
      for (const item of current) {
        if ((!initial.has(item.instanceId) || initial.get(item.instanceId) !== item.connectionRevision)
          && !instances.some(entry => entry.instanceId === item.instanceId)) next.push(item);
      }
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
    const before = store.getState().instances.find((item) => item.instanceId === instanceId);
    pending.set(instanceId, request);
    let applied = false;
    const obsolete = () => {
      const current = store.getState().instances.find(item => item.instanceId === instanceId);
      return pending.get(instanceId) !== request || (!applied && (
        (before && !current) || before?.connectionRevision !== current?.connectionRevision
      ));
    };
    try {
      let denied = false;
      const { instances } = await api(`/api/instances/${encodeURIComponent(instanceId)}/refresh-models`, { method: "POST" }).catch((error: unknown) => {
        // Only a provider refusal carries a usable failure snapshot. App session
        // errors and transport failures cannot invalidate provider credentials.
        if (!(error instanceof ApiError && error.status === 502 && error.body?.code === "key_rejected")) throw error;
        denied = true;
        return error.body;
      });
      if (obsolete()) return "superseded";
      // The endpoint returns all providers, but only the requested one was refreshed.
      const entry: InstanceInfo | undefined = Array.isArray(instances) ? instances.find((item) => item?.instanceId === instanceId) : undefined;
      if (!entry?.snapshot || !Array.isArray(entry.models?.options) || (denied && !needsApiKey(entry))) throw new Error(t("engineSetup.invalidStatus"));
      const current = store.getState().instances;
      const index = current.findIndex((item) => item.instanceId === instanceId);
      // A saved replacement key can change auth while the old catalog request is pending.
      const now = current[index];
      if (before && now && needsApiKey(before) !== needsApiKey(now) && needsApiKey(entry) !== needsApiKey(now)) return "superseded";
      const next = [...current];
      if (index < 0) next.push(entry);
      else next[index] = entry;
      applied = true;
      updated.set(instanceId, ++revision);
      store.dispatch({ type: "instances", instances: next });
      if (needsApiKey(entry)) throw new ApiError(t("keys.testRejected"), 502, { code: "key_rejected" });
    } catch (error) {
      if (obsolete()) return "superseded";
      throw error;
    } finally {
      if (pending.get(instanceId) === request) pending.delete(instanceId);
    }
  };
  return { refreshModels, refreshInstances, beginSnapshot };
}
