import { NEXORA_MODEL_PRESETS, type ModelOrigin } from "./nexora-cloud";

/**
 * NEXORA-1 Unified Model Registry
 *
 * Strictly separates proprietary NEXORA-1 research models from third-party
 * routed models. Cloud providers remain active until NEXORA-1 checkpoints
 * are trained, loaded, evaluated, and verified.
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
    id: "nexora-1-tiny",
    label: "NEXORA-1 Tiny",
    subtitle: "Independent Transformer (untrained weights)",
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

export function listAllRegisteredModels(): RegisteredModel[] {
  const thirdParty: RegisteredModel[] = NEXORA_MODEL_PRESETS.map((p) => ({
    id: p.id,
    label: p.label,
    subtitle: p.subtitle,
    origin: p.origin,
    status: "active",
    runtime: "cloud_proxy",
  }));

  return [...NEXORA_1_MODELS, ...thirdParty];
}
