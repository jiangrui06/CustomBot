import { useEffect, useMemo, useState } from "react";
import { api } from "@/state/store";
import { GRAPH_LIMIT, type GraphData } from "../../../shared/knowledge-graph";
import { graphFromDocuments, graphSimulation, indexGraphData, projectLayout, settledPoints,
  type GraphDocument, type GraphPoint, type LayoutInput } from "./knowledge-graph";

const EMPTY: GraphData = { nodes: [], links: [] };

/** The listing is also a revision token. Never render a response for another selection or refresh. */
export function useKnowledgeGraph(
  visible: boolean,
  libraryId: string | undefined,
  documents: { id: string; name: string }[],
  provided: GraphDocument[] | undefined,
) {
  const [revision, setRevision] = useState(0);
  const request = useMemo(() => {
    if (!visible || !libraryId || provided || !documents.length) return null;
    return { libraryId, revision, documents };
  }, [visible, libraryId, provided, documents, revision]);
  const [response, setResponse] = useState<{ request: typeof request; data?: GraphData; error?: string }>();
  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    void api<GraphData>("/api/custombot/knowledge/" + encodeURIComponent(request.libraryId) + "/graph", {
      signal: controller.signal,
    }).then(data => {
      if (!controller.signal.aborted) setResponse({ request, data });
    }).catch(cause => {
      if (!controller.signal.aborted) setResponse({ request, error: String(cause) });
    });
    return () => controller.abort();
  }, [request]);
  const current = request && response?.request === request ? response : undefined;
  const index = useMemo(() => {
    const graph = visible && provided
      ? graphFromDocuments(provided, GRAPH_LIMIT)
      : current?.data ?? EMPTY;
    return indexGraphData(graph);
  }, [current, visible, provided]);
  return { index, loading: !!request && !current, error: current?.error, refresh: () => setRevision(n => n + 1) };
}

/** Older renderers may block workers. Yield after a short slice so the fallback remains interruptible. */
function scheduleFallback(input: LayoutInput, done: (points: GraphPoint[]) => void) {
  const simulation = graphSimulation(input);
  let left = 130;
  function step() {
    const deadline = performance.now() + 5;
    do { simulation.tick(); left--; } while (left && performance.now() < deadline);
    if (left) timer = setTimeout(step, 0);
    else done(simulation.nodes());
  }
  let timer = setTimeout(step, 0);
  return () => clearTimeout(timer);
}

export function useGraphLayout(input: LayoutInput, width: number, height: number) {
  const [finished, setFinished] = useState<{ input: LayoutInput; points: GraphPoint[] }>();
  useEffect(() => {
    if (!input.ids.length) return;
    let disposed = false;
    const done = (points: GraphPoint[]) => {
      if (!disposed) setFinished({ input, points });
    };
    // Small local graphs need no worker startup or network round trip.
    if (input.ids.length <= 16 && input.links.length <= 48) {
      done(settledPoints(input));
      return;
    }
    let worker: Worker | undefined;
    let cancel: (() => void) | undefined;
    const fallback = () => {
      worker?.terminate();
      if (!disposed && !cancel) cancel = scheduleFallback(input, done);
    };
    try {
      worker = new Worker(new URL("./knowledge-layout.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (event: MessageEvent<GraphPoint[]>) => {
        worker?.terminate();
        done(event.data);
      };
      worker.onerror = event => { event.preventDefault(); fallback(); };
      worker.onmessageerror = fallback;
      worker.postMessage(input);
    } catch { fallback(); }
    return () => { disposed = true; worker?.terminate(); cancel?.(); };
  }, [input]);
  const points = finished?.input === input ? finished.points : undefined;
  const layout = useMemo(() => projectLayout(points ?? [], input.links, width, height), [points, input, width, height]);
  return { layout, pending: !!input.ids.length && !points };
}
