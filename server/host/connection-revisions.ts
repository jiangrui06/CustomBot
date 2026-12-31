import { randomUUID } from "node:crypto";
import { adaptationHash } from "../ai-adaptation.ts";
import type { InstanceConfig, ProviderSnapshot } from "../contracts.ts";

/** An instance id can survive a change of account, URL or key. Only the random
 * version travels over the wire. The internal configuration hash never does. */
export function createConnectionRevisions() {
  const versions = new Map<string, { fingerprint: string; revision: string }>();
  return (id: string, config: InstanceConfig | undefined, snapshot?: ProviderSnapshot) => {
    if (!config) {
      versions.delete(id);
      return undefined;
    }
    const fingerprint = adaptationHash({
      config, account: snapshot?.account, billing: snapshot?.billing,
      authenticated: snapshot?.authenticated, state: snapshot?.state ?? "unavailable",
    });
    const current = versions.get(id);
    if (current?.fingerprint === fingerprint) return current.revision;
    const revision = randomUUID();
    versions.set(id, { fingerprint, revision });
    return revision;
  };
}
