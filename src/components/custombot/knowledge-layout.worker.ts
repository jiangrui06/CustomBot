import { settledPoints, type LayoutInput } from "./knowledge-graph";

// Only IDs, membership and edges are needed, never document text.
self.onmessage = ({ data }: MessageEvent<LayoutInput>) => self.postMessage(settledPoints(data));
