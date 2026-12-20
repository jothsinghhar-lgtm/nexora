import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  buildOpenRouterHeaders,
  getOpenRouterServerKey,
  resolveUpstreamModel,
} from "@/lib/ai/nexora-cloud";

const requestSchema = z.object({
  model: z.string().max(100).optional(),
  webSearch: z.boolean().optional().default(false),
  stream: z.boolean().optional().default(true),
  messages: z
    .array(
      z.object({
        role: z.enum(["system", "user", "assistant"]),
        content: z.string().min(1).max(20_000),
      })
    )
    .min(1)
    .max(30),
});

// Simple in-memory per-IP rate limiter (30 requests / 60s) for single-node deployments.
const buckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = buckets.get(ip);
  if (!entry || entry.resetAt <= now) {
    buckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 30) return false;
  entry.count += 1;
  return true;
}

export async function POST(req: NextRequest) {
  const apiKey = getOpenRouterServerKey();
  if (!apiKey) {
    return NextResponse.json(
      { error: "Nexora Cloud key is not configured on the server yet." },
      { status: 503 }
    );
  }

  // Optional shared mobile app token when deployed publicly.
  const requiredToken = (process.env.MOBILE_APP_TOKEN || "").trim();
  if (requiredToken) {
    const authHeader = req.headers.get("authorization") || "";
    if (authHeader !== `Bearer ${requiredToken}`) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
  }

  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";
  if (!checkRateLimit(clientIp)) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request payload.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const upstreamModel = resolveUpstreamModel(parsed.data.model);
  const payload: Record<string, unknown> = {
    model: upstreamModel,
    messages: parsed.data.messages,
    stream: parsed.data.stream,
  };
  if (parsed.data.webSearch) {
    payload.tools = [{ type: "openrouter:web_search" }];
  }

  const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: buildOpenRouterHeaders(apiKey, parsed.data.stream),
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(90_000),
  }).catch(() => null);

  if (!upstream) {
    return NextResponse.json(
      { error: "Could not reach Nexora Cloud upstream." },
      { status: 502 }
    );
  }

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => "");
    let message = `Nexora AI request failed (${upstream.status}).`;
    try {
      const json = JSON.parse(errText) as { error?: { message?: string } };
      if (json.error?.message) message = json.error.message;
    } catch {
      // Keep generic white-labeled error message.
    }
    return NextResponse.json({ error: message }, { status: upstream.status });
  }

  if (!parsed.data.stream || !upstream.body) {
    const data = await upstream.json();
    return NextResponse.json(data);
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
