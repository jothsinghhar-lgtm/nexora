import { NextRequest, NextResponse } from "next/server";
import { buildDemoStoryboard } from "@/lib/ai/demo-fallback";
import { requireApiUser, verifySameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createVideoSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const videos = await prisma.videoProject.findMany({
    where: { userId: auth.user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      scenes: { orderBy: { orderIndex: "asc" } },
    },
  });

  return NextResponse.json({ videos });
}

export async function POST(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return originErr;

  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createVideoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const scenes = parsed.data.autoStoryboard
    ? buildDemoStoryboard(parsed.data.title, parsed.data.prompt)
    : [
        {
          orderIndex: 0,
          title: parsed.data.title,
          narration: `Welcome to ${parsed.data.title}.`,
          caption: parsed.data.prompt.slice(0, 80) || "Opening scene",
          durationSec: 4,
          bgColor: "#0a101d",
          accentColor: "#06b6d4",
        },
      ];

  const video = await prisma.videoProject.create({
    data: {
      userId: auth.user.id,
      title: parsed.data.title,
      prompt: parsed.data.prompt,
      aspectRatio: parsed.data.aspectRatio,
      voiceEnabled: parsed.data.voiceEnabled,
      status: "DRAFT",
      scenes: { create: scenes },
    },
    include: { scenes: { orderBy: { orderIndex: "asc" } } },
  });

  return NextResponse.json({ video }, { status: 201 });
}
