import { assertSafeFetchUrl } from "../ssrf";

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  engine: string;
}

export interface SearxngHealth {
  online: boolean;
  baseUrl: string;
  latencyMs: number;
  error?: string;
}

export async function checkSearxngHealth(
  baseUrl: string,
  timeoutMs = 3000
): Promise<SearxngHealth> {
  const started = Date.now();
  try {
    const res = await fetch(`${baseUrl}/search?q=nexora&format=json`, {
      method: "GET",
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        online: false,
        baseUrl,
        latencyMs: Date.now() - started,
        error: `SearXNG returned HTTP ${res.status}`,
      };
    }
    return {
      online: true,
      baseUrl,
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    return {
      online: false,
      baseUrl,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : "Could not reach SearXNG service.",
    };
  }
}

export async function searxngSearch(
  baseUrl: string,
  query: string,
  limit = 6,
  timeoutMs = 6000
): Promise<SearchResult[]> {
  const url = new URL(`${baseUrl}/search`);
  url.searchParams.set("q", query);
  url.searchParams.set("format", "json");
  url.searchParams.set("safesearch", "1");

  const res = await fetch(url.toString(), {
    method: "GET",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`SearXNG search failed (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as {
    results?: Array<{
      title?: string;
      url?: string;
      content?: string;
      engine?: string;
    }>;
  };

  return (data.results || [])
    .filter((r) => Boolean(r.url && r.title))
    .slice(0, limit)
    .map((r) => ({
      title: String(r.title).trim().slice(0, 180),
      url: String(r.url).trim(),
      snippet: String(r.content || "").trim().slice(0, 420),
      engine: String(r.engine || "searxng"),
    }));
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export async function fetchAndExtractPage(
  rawUrl: string,
  timeoutMs = 7000
): Promise<{ url: string; title: string; text: string }> {
  const safeUrl = await assertSafeFetchUrl(rawUrl);

  const res = await fetch(safeUrl.toString(), {
    method: "GET",
    redirect: "manual",
    headers: {
      "User-Agent": "NexoraBot/1.0 (+self-hosted-workspace)",
      Accept: "text/html,text/plain;q=0.9",
    },
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (res.status >= 300 && res.status < 400) {
    throw new Error("Redirects are blocked during automated page extraction for safety.");
  }

  if (!res.ok) {
    throw new Error(`Page returned HTTP ${res.status}.`);
  }

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
    throw new Error(`Unsupported content type: ${contentType || "unknown"}`);
  }

  const rawBody = (await res.text()).slice(0, 200_000);
  const titleMatch = rawBody.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripHtmlToText(titleMatch[1]).slice(0, 140) : safeUrl.hostname;
  const text = stripHtmlToText(rawBody).slice(0, 4000);

  return {
    url: safeUrl.toString(),
    title,
    text,
  };
}
