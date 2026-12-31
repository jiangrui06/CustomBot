import { useCallback, useRef, useState } from "react";
import { ApiError } from "@/state/api";
import type { useStoreActions } from "@/state/store-select";

type RefreshActions = Pick<ReturnType<typeof useStoreActions>, "refreshInstances" | "refreshModels">;

export function useModelRefresh({ refreshInstances, refreshModels: readModels }: RefreshActions) {
  const [loadingInstances, setLoadingInstances] = useState(false);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [refreshErrors, setRefreshErrors] = useState(() => new Map<string, string>());
  /** When each connection last got a model list through this picker; shown with a later failure. */
  const [lastRefreshed, setLastRefreshed] = useState(() => new Map<string, number>());
  /** Why the last background read of the local engines failed; cleared when the next read starts. */
  const [localRefreshError, setLocalRefreshError] = useState("");
  const inFlight = useRef(false);

  const clearError = (instanceId: string) => setRefreshErrors((previous) => {
    if (!previous.has(instanceId)) return previous;
    const next = new Map(previous);
    next.delete(instanceId);
    return next;
  });

  const refreshLocalInstances = useCallback(() => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoadingInstances(true);
    setLocalRefreshError("");
    void refreshInstances({ cached: true, reportErrors: true })
      .catch((cause) => setLocalRefreshError(cause instanceof Error ? cause.message : String(cause)))
      .finally(() => {
        inFlight.current = false;
        setLoadingInstances(false);
      });
  }, [refreshInstances]);

  const refreshModels = async (instanceId: string | undefined) => {
    if (!instanceId || inFlight.current) return;
    inFlight.current = true;
    setRefreshingId(instanceId);
    try {
      await refreshInstances({ reportErrors: true });
      setLocalRefreshError("");
      if (await readModels(instanceId) === "superseded") return;
      const refreshedAt = Date.now();
      setLastRefreshed((previous) => new Map(previous).set(instanceId, refreshedAt));
      clearError(instanceId);
    } catch (cause) {
      // The connection's key repair card follows its current snapshot. A second
      // copy of that error here would linger even after the key was replaced.
      if (cause instanceof ApiError && cause.body?.code === "key_rejected") return clearError(instanceId);
      // The user can switch connections while a request is pending.
      const detail = cause instanceof Error ? cause.message : String(cause);
      setRefreshErrors((previous) => new Map(previous).set(instanceId, detail));
    } finally {
      inFlight.current = false;
      setRefreshingId(null);
    }
  };

  return { loadingInstances, refreshingId, refreshErrors, lastRefreshed, localRefreshError, refreshLocalInstances, refreshModels };
}
