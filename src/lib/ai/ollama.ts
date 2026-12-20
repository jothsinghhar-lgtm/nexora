export interface OllamaModelInfo {
  name: string;
  sizeBytes?: number;
  modifiedAt?: string;
}

export interface OllamaHealth {
  online: boolean;
  baseUrl: string;
  models: OllamaModelInfo[];
  latencyMs: number;
  error?: string;
}

export interface ChatTurn {
  role: "system" | "user" | "assistant";
  content: string;
}

export async function checkOllamaHealth(
  baseUrl: string,
  timeoutMs = 3000
): Promise<OllamaHealth> {
  const started = Date.now();
  try {
    const res = await fetch(`${baseUrl}/api/tags`, {
      method: "GET",
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        online: false,
        baseUrl,
        models: [],
        latencyMs: Date.now() - started,
        error: `Ollama returned HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as {
      models?: Array<{ name?: string; size?: number; modified_at?: string }>;
    };
    const models = (data.models || [])
      .filter((m): m is { name: string; size?: number; modified_at?: string } =>
        Boolean(m.name)
      )
      .map((m) => ({
        name: m.name,
        sizeBytes: m.size,
        modifiedAt: m.modified_at,
      }));
    return {
      online: true,
      baseUrl,
      models,
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    return {
      online: false,
      baseUrl,
      models: [],
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : "Could not reach Ollama service.",
    };
  }
}

export async function ollamaChatOnce(params: {
  baseUrl: string;
  model: string;
  messages: ChatTurn[];
  format?: "json";
  timeoutMs?: number;
}): Promise<string> {
  const res = await fetch(`${params.baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: params.model,
      messages: params.messages,
      stream: false,
      ...(params.format ? { format: params.format } : {}),
    }),
    signal: AbortSignal.timeout(params.timeoutMs ?? 60_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Ollama chat error (${res.status}): ${body.slice(0, 240)}`);
  }

  const json = (await res.json()) as { message?: { content?: string } };
  if (!json.message?.content) {
    throw new Error("Ollama returned an empty response.");
  }
  return json.message.content;
}

export async function* ollamaChatStream(params: {
  baseUrl: string;
  model: string;
  messages: ChatTurn[];
  timeoutMs?: number;
}): AsyncGenerator<string, void, unknown> {
  const res = await fetch(`${params.baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: params.model,
      messages: params.messages,
      stream: true,
    }),
    signal: AbortSignal.timeout(params.timeoutMs ?? 90_000),
  });

  if (!res.ok || !res.body) {
    const body = await res.text().catch(() => "");
    throw new Error(`Ollama stream error (${res.status}): ${body.slice(0, 240)}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const parsed = JSON.parse(trimmed) as {
            message?: { content?: string };
            done?: boolean;
            error?: string;
          };
          if (parsed.error) throw new Error(parsed.error);
          if (parsed.message?.content) {
            yield parsed.message.content;
          }
          if (parsed.done) return;
        } catch (err) {
          if (err instanceof SyntaxError) continue;
          throw err;
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export async function ollamaEmbedText(params: {
  baseUrl: string;
  model: string;
  text: string;
  timeoutMs?: number;
}): Promise<number[] | null> {
  try {
    const res = await fetch(`${params.baseUrl}/api/embeddings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: params.model,
        prompt: params.text.slice(0, 4000),
      }),
      signal: AbortSignal.timeout(params.timeoutMs ?? 12_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { embedding?: number[] };
    if (Array.isArray(data.embedding) && data.embedding.length > 0) {
      return data.embedding;
    }
    return null;
  } catch {
    return null;
  }
}
