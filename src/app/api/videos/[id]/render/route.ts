import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser, verifySameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { resolveSafeStoragePath } from "@/lib/safe-path";
import { renderVideoProject } from "@/lib/video/renderer";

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
    include: { scenes: { orderBy: { orderIndex: "asc" } } },
  });
  if (!video) {
    return NextResponse.json({ error: "Video project not found." }, { status: 404 });
  }

  if (video.scenes.length === 0) {
    return NextResponse.json(
      { error: "Add at least one scene before rendering." },
      { status: 400 }
    );
  }

  await prisma.videoProject.update({
    where: { id },
    data: { status: "RENDERING", errorMessage: null },
  });

  try {
    const result = await renderVideoProject({
      projectId: video.id,
      aspectRatio: video.aspectRatio,
      voiceEnabled: video.voiceEnabled,
      scenes: video.scenes,
    });

    // Clean up previous rendered file if replaced.
    if (video.outputPath && video.outputPath !== result.filename) {
      try {
        const oldPath = resolveSafeStoragePath("videos", video.outputPath);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      } catch {
        // Ignore cleanup errors.
      }
    }

    const updated = await prisma.videoProject.update({
      where: { id },
      data: {
        status: "READY",
        outputPath: result.filename,
        sizeBytes: result.sizeBytes,
        durationSec: result.durationSec,
        errorMessage: null,
      },
      include: { scenes: { orderBy: { orderIndex: "asc" } } },
    });

    return NextResponse.json({
      video: updated,
      usedTts: result.usedTts,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "FFmpeg render failed.";
    await prisma.videoProject.update({
      where: { id },
      data: { status: "FAILED", errorMessage: message.slice(0, 500) },
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
