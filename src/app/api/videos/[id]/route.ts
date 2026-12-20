import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser, verifySameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { resolveSafeStoragePath } from "@/lib/safe-path";
import { updateVideoSchema } from "@/lib/validators";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const video = await prisma.videoProject.findFirst({
    where: { id, userId: auth.user.id },
    include: { scenes: { orderBy: { orderIndex: "asc" } } },
  });

  if (!video) {
    return NextResponse.json({ error: "Video project not found." }, { status: 404 });
  }

  return NextResponse.json({ video });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originErr = verifySameOrigin(req);
  if (originErr) return originErr;

  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.videoProject.findFirst({
    where: { id, userId: auth.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Video project not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = updateVideoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (parsed.data.scenes) {
      await tx.videoScene.deleteMany({ where: { videoProjectId: id } });
      await tx.videoScene.createMany({
        data: parsed.data.scenes.map((sc, idx) => ({
          videoProjectId: id,
          orderIndex: idx,
          title: sc.title,
          narration: sc.narration,
          caption: sc.caption,
          durationSec: sc.durationSec,
          bgColor: sc.bgColor,
          accentColor: sc.accentColor,
          imagePath: sc.imagePath && /^[a-zA-Z0-9._-]+$/.test(sc.imagePath) ? sc.imagePath : null,
        })),
      });
    }

    return tx.videoProject.update({
      where: { id },
      data: {
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.prompt !== undefined ? { prompt: parsed.data.prompt } : {}),
        ...(parsed.data.aspectRatio !== undefined ? { aspectRatio: parsed.data.aspectRatio } : {}),
        ...(parsed.data.voiceEnabled !== undefined ? { voiceEnabled: parsed.data.voiceEnabled } : {}),
      },
      include: { scenes: { orderBy: { orderIndex: "asc" } } },
    });
  });

  return NextResponse.json({ video: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originErr = verifySameOrigin(req);
  if (originErr) return originErr;

  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.videoProject.findFirst({
    where: { id, userId: auth.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Video project not found." }, { status: 404 });
  }

  if (existing.outputPath) {
    try {
      const mp4Path = resolveSafeStoragePath("videos", existing.outputPath);
      if (fs.existsSync(mp4Path)) fs.unlinkSync(mp4Path);
    } catch {
      // Ignore missing file on cleanup.
    }
  }

  await prisma.videoProject.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
