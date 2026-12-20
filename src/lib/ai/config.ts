import { prisma } from "../db";
import { validateServiceBaseUrl } from "../ssrf";

export interface RuntimeConfig {
  ollamaBaseUrl: string;
  searxngBaseUrl: string;
  defaultChatModel: string;
  defaultCodeModel: string;
  defaultEmbedModel: string;
  allowRegistration: boolean;
  demoFallbackEnabled: boolean;
}

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return value.toLowerCase() === "true" || value === "1";
}

export async function getRuntimeConfig(): Promise<RuntimeConfig> {
  const rows = await prisma.appSetting.findMany();
  const map = new Map<string, string>();
  for (const row of rows) {
    map.set(row.key, row.value);
  }

  return {
    ollamaBaseUrl: (
      map.get("ollamaBaseUrl") ||
      process.env.OLLAMA_BASE_URL ||
      "http://localhost:11434"
    ).replace(/\/+$/, ""),
    searxngBaseUrl: (
      map.get("searxngBaseUrl") ||
      process.env.SEARXNG_BASE_URL ||
      "http://localhost:8080"
    ).replace(/\/+$/, ""),
    defaultChatModel:
      map.get("defaultChatModel") || process.env.DEFAULT_CHAT_MODEL || "llama3.2:latest",
    defaultCodeModel:
      map.get("defaultCodeModel") || process.env.DEFAULT_CODE_MODEL || "qwen2.5-coder:7b",
    defaultEmbedModel:
      map.get("defaultEmbedModel") ||
      process.env.DEFAULT_EMBED_MODEL ||
      "nomic-embed-text:latest",
    allowRegistration: map.has("allowRegistration")
      ? parseBool(map.get("allowRegistration"), true)
      : parseBool(process.env.ALLOW_REGISTRATION, true),
    demoFallbackEnabled: map.has("demoFallbackEnabled")
      ? parseBool(map.get("demoFallbackEnabled"), true)
      : parseBool(process.env.DEMO_FALLBACK_ENABLED, true),
  };
}

export async function updateRuntimeConfig(
  patch: Partial<RuntimeConfig>
): Promise<RuntimeConfig> {
  const entries: Array<[string, string]> = [];

  if (patch.ollamaBaseUrl !== undefined) {
    entries.push(["ollamaBaseUrl", validateServiceBaseUrl(patch.ollamaBaseUrl)]);
  }
  if (patch.searxngBaseUrl !== undefined) {
    entries.push(["searxngBaseUrl", validateServiceBaseUrl(patch.searxngBaseUrl)]);
  }
  if (patch.defaultChatModel !== undefined) {
    entries.push(["defaultChatModel", patch.defaultChatModel.trim()]);
  }
  if (patch.defaultCodeModel !== undefined) {
    entries.push(["defaultCodeModel", patch.defaultCodeModel.trim()]);
  }
  if (patch.defaultEmbedModel !== undefined) {
    entries.push(["defaultEmbedModel", patch.defaultEmbedModel.trim()]);
  }
  if (patch.allowRegistration !== undefined) {
    entries.push(["allowRegistration", String(patch.allowRegistration)]);
  }
  if (patch.demoFallbackEnabled !== undefined) {
    entries.push(["demoFallbackEnabled", String(patch.demoFallbackEnabled)]);
  }

  await prisma.$transaction(
    entries.map(([key, value]) =>
      prisma.appSetting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      })
    )
  );

  return getRuntimeConfig();
}
