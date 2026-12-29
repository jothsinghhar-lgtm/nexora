import { type ModelOrigin } from "./nexora-cloud";

/**
 * NEXORA-1 Unified Model Registry
 *
 * Third-party OpenRouter models have been removed per owner request.
 * Only independent NEXORA-1 models remain registered.
 */

export type ModelStatus = "active" | "research_untrained" | "local_optional";

export interface RegisteredModel {
  id: string;
  label: string;
  subtitle: string;
  origin: ModelOrigin;
  status: ModelStatus;
  runtime: "cloud_proxy" | "ollama" | "local_onnx_planned";
  params?: string;
}

export const NEXORA_1_MODELS: RegisteredModel[] = [
  {
    id: "nexora-1-nano",
    label: "NEXORA-1 Nano",
    subtitle: "Experimental 250-step checkpoint (ONNX exported)",
    origin: "nexora",
    status: "local_optional",
    runtime: "local_onnx_planned",
    params: "4.2M",
  },
  {
    id: "nexora-1-tiny",
    label: "NEXORA-1 Tiny",
    subtitle: "Independent Transformer preset (untrained)",
    origin: "nexora",
    status: "research_untrained",
    runtime: "local_onnx_planned",
    params: "~30M",
  },
  {
    id: "nexora-1-mini",
    label: "NEXORA-1 Mini",
    subtitle: "Single-GPU research preset (untrained)",
    origin: "nexora",
    status: "research_untrained",
    runtime: "local_onnx_planned",
    params: "~150M",
  },
  {
    id: "nexora-1-small",
    label: "NEXORA-1 Small",
    subtitle: "Multi-GPU milestone preset (untrained)",
    origin: "nexora",
    status: "research_untrained",
    runtime: "local_onnx_planned",
    params: "~1B",
  },
];

export const THIRD_PARTY_CLAUDE_MODELS: RegisteredModel[] = [
  {
    id: "claude-opus-5.6",
    label: "Claude Opus 5.6",
    subtitle: "Anthropic flagship · 1M ctx · 128K out (OpenRouter)",
    origin: "third_party",
    status: "active",
    runtime: "cloud_proxy",
  },
  {
    id: "claude-opus-5.5",
    label: "Claude Opus 5.5",
    subtitle: "Anthropic Opus 5.5 · 1M ctx · 128K out (OpenRouter)",
    origin: "third_party",
    status: "active",
    runtime: "cloud_proxy",
  },
];

export function listAllRegisteredModels(): RegisteredModel[] {
  return [...THIRD_PARTY_CLAUDE_MODELS, ...NEXORA_1_MODELS];
}

