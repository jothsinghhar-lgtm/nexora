export type ModelOrigin = "nexora" | "third_party";

export interface NexoraModelPreset {
  id: string;
  label: string;
  subtitle: string;
  upstream: string;
  origin: ModelOrigin;
}

export const NEXORA_MODEL_PRESETS: NexoraModelPreset[] = [
  {
    id: "nexora-auto",
    label: "Nexora Auto",
    subtitle: "Balanced · free tier router",
    upstream: "openrouter/free",
    origin: "third_party",
  },
  {
    id: "nexora-auto-code",
    label: "Nexora Auto Code",
    subtitle: "Smart coding agent router",
    upstream: "openrouter/auto-code",
    origin: "third_party",
  },
  {
    id: "nexora-fast",
    label: "Nexora Fast",
    subtitle: "Low latency everyday chat",
    upstream: "openai/gpt-4o-mini",
    origin: "third_party",
  },
  {
    id: "nexora-flash",
    label: "Nexora Flash",
    subtitle: "Quick reasoning & summaries",
    upstream: "google/gemini-2.5-flash",
    origin: "third_party",
  },
  {
    id: "nexora-pro",
    label: "Nexora Pro",
    subtitle: "Deep writing & complex tasks",
    upstream: "anthropic/claude-sonnet-4",
    origin: "third_party",
  },
  {
    id: "nexora-coder",
    label: "Nexora Coder",
    subtitle: "App building & debugging",
    upstream: "qwen/qwen-2.5-coder-32b-instruct",
    origin: "third_party",
  },
  {
    id: "nexora-deep",
    label: "Nexora Deep",
    subtitle: "Analysis & structured plans",
    upstream: "deepseek/deepseek-chat",
    origin: "third_party",
  },
  {
    id: "nexora-deepseek-r1",
    label: "Nexora Reasoning",
    subtitle: "Deep step-by-step thinking",
    upstream: "deepseek/deepseek-r1",
    origin: "third_party",
  },
  {
    id: "nexora-kimi",
    label: "Nexora Kimi",
    subtitle: "Long-context coding & research",
    upstream: "moonshotai/kimi-k2",
    origin: "third_party",
  },
  {
    id: "nexora-nemotron",
    label: "Nexora Nemotron",
    subtitle: "High-speed open-weight model",
    upstream: "nvidia/llama-3.1-nemotron-70b-instruct",
    origin: "third_party",
  },
];

export function resolveUpstreamModel(modelId?: string): string {
  const clean = (modelId || "nexora-auto").trim();
  const preset = NEXORA_MODEL_PRESETS.find((p) => p.id === clean);
  if (preset) return preset.upstream;
  // Pass through explicit provider/model IDs only when safe characters match.
  if (/^[a-zA-Z0-9._:/-]+$/.test(clean) && clean.length <= 100) {
    return clean;
  }
  return "openrouter/free";
}

export function getOpenRouterServerKey(): string {
  return (process.env.OPENROUTER_API_KEY || "").trim();
}

export function buildOpenRouterHeaders(apiKey: string, sse = false): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    Accept: sse ? "text/event-stream" : "application/json",
    "HTTP-Referer": process.env.NEXORA_PUBLIC_URL || "https://nexora.studio",
    "X-OpenRouter-Title": "Nexora",
    "X-Title": "Nexora",
  };
}
