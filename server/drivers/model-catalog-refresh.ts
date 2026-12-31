import { beginCatalogCheck, rejectsKey } from "../key-rejections.ts";

interface CatalogRequest {
  current(): boolean;
  read(): Promise<Response>;
}

/** Startup discovery is best effort. Explicit refresh must distinguish a retained
 * catalog from a new one. Nothing from a provider error body reaches the UI. */
export function modelCatalogRefresh(
  url: string,
  key: string,
  load: (request: CatalogRequest) => Promise<void | false>,
) {
  let generation = 0;
  return async (): Promise<void | false> => {
    if (!key) return false;
    const mine = ++generation;
    const current = () => mine === generation;
    const finish = beginCatalogCheck(url, key);
    let readList = false;
    const read = async () => {
      const response = await fetch(`${url}/models`, {
        headers: { authorization: `Bearer ${key}` }, redirect: "error", signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) {
        const detail = [400, 401, 403].includes(response.status) ? await response.text().catch(() => "") : "";
        if (current() && rejectsKey(response.status, detail)) finish("rejected");
        throw new Error("Model list unavailable");
      }
      readList = true;
      return response;
    };
    try {
      if (await load({ current, read }) === false || !current()) return false;
      if (readList) finish("accepted");
    } catch {
      return false;
    } finally {
      finish("unknown");
    }
  };
}
