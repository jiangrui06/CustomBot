export interface AiCandidate {
  id: string;
  name: string;
  driver: string;
  location: string;
  source: "cli" | "desktop" | "configured" | "local-api" | "provider";
  setupInstanceId?: string;
  selectable: boolean;
  reason?: string;
  models?: string[];
  installsRuntime?: boolean;
  experimentalAdapter?: "zcode";
}
export interface AiManualInput {
  name: string;
  driver: string;
  cli?: string;
  environment?: Record<string, string>;
  url?: string;
  key?: string;
  model?: string;
}
