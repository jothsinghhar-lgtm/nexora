import { NextRequest, NextResponse } from "next/server";
import { getRuntimeConfig } from "@/lib/ai/config";
import { checkOllamaHealth } from "@/lib/ai/ollama";
import { checkSearxngHealth } from "@/lib/ai/searxng";
import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { checkBinary } from "@/lib/video/renderer";

export async function GET(req: NextRequest) {
  const user = await getUserFromRequest(req);
  let dbOnline = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOnline = true;
  } catch {
    dbOnline = false;
  }

  if (!user) {
    return NextResponse.json({
      status: dbOnline ? "ok" : "degraded",
      database: dbOnline,
    });
  }

  const config = await getRuntimeConfig();
  const [ollama, searxng, ffmpeg, espeak] = await Promise.all([
    checkOllamaHealth(config.ollamaBaseUrl, 2500),
    checkSearxngHealth(config.searxngBaseUrl, 2500),
    checkBinary("ffmpeg", ["-version"]),
    checkBinary("espeak-ng", ["--version"]),
  ]);

  return NextResponse.json({
    status: dbOnline ? "ok" : "degraded",
    database: dbOnline,
    config: {
      defaultChatModel: config.defaultChatModel,
      defaultCodeModel: config.defaultCodeModel,
      defaultEmbedModel: config.defaultEmbedModel,
      demoFallbackEnabled: config.demoFallbackEnabled,
      allowRegistration: config.allowRegistration,
      ...(user.role === "ADMIN"
        ? {
            ollamaBaseUrl: config.ollamaBaseUrl,
            searxngBaseUrl: config.searxngBaseUrl,
          }
        : {}),
    },
    services: {
      ollama: {
        online: ollama.online,
        models: ollama.models,
        latencyMs: ollama.latencyMs,
        error: ollama.error,
        ...(user.role === "ADMIN" ? { baseUrl: ollama.baseUrl } : {}),
      },
      searxng: {
        online: searxng.online,
        latencyMs: searxng.latencyMs,
        error: searxng.error,
        ...(user.role === "ADMIN" ? { baseUrl: searxng.baseUrl } : {}),
      },
      ffmpeg,
      espeak,
    },
  });
}
