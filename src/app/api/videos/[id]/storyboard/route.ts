import { NextRequest, NextResponse } from "next/server";
import { getRuntimeConfig } from "@/lib/ai/config";
import { buildDemoStoryboard } from "@/lib/ai/demo-fallback";
import { checkOllamaHealth, ollamaChatOnce } from "@/lib/ai/ollama";
import { requireApiUser, verifySameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originErr = verifySameOrigin(req);
  if (originErr) return originErr;

  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const video = await prisma.videoProject.findFirst({
    where: { id, userId: auth.user.id },
  });
  if (!video) {
    return NextResponse.json({ error: "Video project not found." }, { status: 404 });
  }

  const config = await getRuntimeConfig();
  const ollama = await checkOllamaHealth(config.ollamaBaseUrl, 2000);

  let scenes = buildDemoStoryboard(video.title, video.prompt);
  let providerSource: "ollama" | "demo" = "demo";

  if (ollama.online) {
    try {
      const raw = await ollamaChatOnce({
        baseUrl: config.ollamaBaseUrl,
        model: config.defaultChatModel,
        format: "json",
        timeoutMs: 45_000,
        messages: [
          {
            role: "system",
            content:
              'Return ONLY valid JSON: {"scenes":[{"title":"...","narration":"...","caption":"...","durationSec":4,"bgColor":"#0a101d","accentColor":"#06b6d4"}]}. Produce 4 crisp video scenes.',
          },
          {
            role: "user",
            content: `Video title: ${video.title}\nPrompt: ${video.prompt || video.title}`,
          },
        ],
      });
      const parsed = JSON.parse(raw) as {
        scenes?: Array<{
          title?: string;
          narration?: string;
          caption?: string;
          durationSec?: number;
          bgColor?: string;
          accentColor?: string;
        }>;
      };
      if (Array.isArray(parsed.scenes) && parsed.scenes.length >= 2) {
        scenes = parsed.scenes.slice(0, 8).map((s, idx) => ({
          orderIndex: idx,
          title: String(s.title || `Scene ${idx + 1}`).slice(0, 100),
          narration: String(s.narration || "").slice(0, 600),
          caption: String(s.caption || "").slice(0, 180),
          durationSec: Math.max(2, Math.min(15, Number(s.durationSec) || 4)),
          bgColor: /^#[0-9a-fA-F]{6}$/.test(String(s.bgColor || "")) ? String(s.bgColor) : "#0a101d",
          accentColor: /^#[0-9a-fA-F]{6}$/.test(String(s.accentColor || "")) ? String(s.accentColor) : "#06b6d4",
        }));
        providerSource = "ollama";
      }
    } catch {
      if (!config.demoFallbackEnabled) {
        return NextResponse.json(
          { error: "Ollama failed to generate a storyboard." },
          { status: 502 }
        );
      }
    }
  } else if (!config.demoFallbackEnabled) {
    return NextResponse.json(
      { error: "Ollama is offline and Demo Fallback Mode is disabled." },
      { status: 503 }
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.videoScene.deleteMany({ where: { videoProjectId: id } });
    await tx.videoScene.createMany({
      data: scenes.map((sc, idx) => ({
        videoProjectId: id,
        orderIndex: idx,
        title: sc.title,
        narration: sc.narration,
        caption: sc.caption,
        durationSec: sc.durationSec,
        bgColor: sc.bgColor,
        accentColor: sc.accentColor,
      })),
    });
    return tx.videoProject.findUnique({
      where: { id },
      include: { scenes: { orderBy: { orderIndex: "asc" } } },
    });
  });

  return NextResponse.json({ providerSource, video: updated });
}
