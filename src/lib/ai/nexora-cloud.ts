export type ModelOrigin = "nexora" | "third_party";

export interface NexoraModelPreset {
  id: string;
  label: string;
  subtitle: string;
  upstream: string;
  origin: ModelOrigin;
}

// Third-party OpenRouter presets have been removed per owner request.
// Only independent NEXORA-1 models remain registered.
export const NEXORA_MODEL_PRESETS: NexoraModelPreset[] = [
  {
    id: "nexora-1-nano",
    label: "NEXORA-1 Nano",
    subtitle: "Independent ~4.2M Transformer (CPU experiment)",
    upstream: "nexora-1-nano",
    origin: "nexora",
  },
  {
    id: "nexora-1-tiny",
    label: "NEXORA-1 Tiny",
    subtitle: "Independent ~30M preset (untrained)",
    upstream: "nexora-1-tiny",
    origin: "nexora",
  },
  {
    id: "nexora-1-mini",
    label: "NEXORA-1 Mini",
    subtitle: "Independent ~150M preset (untrained)",
    upstream: "nexora-1-mini",
    origin: "nexora",
  },
  {
    id: "nexora-1-small",
    label: "NEXORA-1 Small",
    subtitle: "Independent ~1B preset (untrained)",
    upstream: "nexora-1-small",
    origin: "nexora",
  },
];

export function resolveUpstreamModel(modelId?: string): string {
  const clean = (modelId || "nexora-1-nano").trim();
  const preset = NEXORA_MODEL_PRESETS.find((p) => p.id === clean);
  return preset ? preset.upstream : "nexora-1-nano";
}

// OpenRouter has been disabled per owner request.
export function getOpenRouterServerKey(): string {
  return "";
}

export function buildOpenRouterHeaders(_apiKey: string, sse = false): Record<string, string> {
  return {
    "Content-Type": "application/json",
    Accept: sse ? "text/event-stream" : "application/json",
  };
}
