export type ModelOrigin = "nexora" | "third_party";

export interface NexoraModelPreset {
  id: string;
  label: string;
  subtitle: string;
  upstream: string;
  origin: ModelOrigin;
}

export const CLAUDE_OPUS_DEFAULT_MODEL = "anthropic/claude-opus-5.6";

export const NEXORA_MODEL_PRESETS: NexoraModelPreset[] = [
  {
    id: "claude-opus-5.6",
    label: "Claude Opus 5.6",
    subtitle: "Anthropic flagship · 1M ctx · coding & reasoning (third-party)",
    upstream: "anthropic/claude-opus-5.6",
    origin: "third_party",
  },
  {
    id: "claude-opus-5.5",
    label: "Claude Opus 5.5",
    subtitle: "Anthropic Opus 5.5 · 1M ctx · balanced flagship (third-party)",
    upstream: "anthropic/claude-opus-5.5",
    origin: "third_party",
  },
  {
    id: "nexora-1-nano",
    label: "NEXORA-1 Nano",
    subtitle: "Independent ~4.2M Transformer (local ONNX)",
    upstream: "nexora-1-nano",
    origin: "nexora",
  },
  {
    id: "nexora-1-tiny",
    label: "NEXORA-1 Tiny",
    subtitle: "Independent ~11M Transformer (local ONNX)",
    upstream: "nexora-1-tiny",
    origin: "nexora",
  },
  {
    id: "nexora-1-mini",
    label: "NEXORA-1 Mini",
    subtitle: "Independent ~100.7M preset (untrained, GPU required)",
    upstream: "nexora-1-mini",
    origin: "nexora",
  },
  {
    id: "nexora-1-small",
    label: "NEXORA-1 Small",
    subtitle: "Independent ~1B preset (untrained, GPU required)",
    upstream: "nexora-1-small",
    origin: "nexora",
  },
];

export function resolveUpstreamModel(modelId?: string): string {
  const clean = (modelId || "nexora-1-nano").trim();
  const preset = NEXORA_MODEL_PRESETS.find((p) => p.id === clean || p.upstream === clean);
  return preset ? preset.upstream : "nexora-1-nano";
}

export function resolveModelOrigin(modelId?: string): ModelOrigin {
  const clean = (modelId || "nexora-1-nano").trim();
  const preset = NEXORA_MODEL_PRESETS.find((p) => p.id === clean || p.upstream === clean);
  return preset ? preset.origin : "nexora";
}

/** Server-side only: never import or expose this in client components. */
export function getOpenRouterServerKey(): string {
  return process.env.OPENROUTER_API_KEY?.trim() || "";
}

export function buildOpenRouterHeaders(apiKey: string, sse = false): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: sse ? "text/event-stream" : "application/json",
    "HTTP-Referer": "https://nexora-ai-app.cloud.run",
    "X-Title": "NEXORA AI",
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

