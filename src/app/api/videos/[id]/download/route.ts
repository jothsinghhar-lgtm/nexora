import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { resolveSafeStoragePath } from "@/lib/safe-path";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const video = await prisma.videoProject.findFirst({
    where: { id, userId: auth.user.id },
  });

  if (!video || !video.outputPath) {
    return NextResponse.json({ error: "Rendered video not found." }, { status: 404 });
  }

  let filePath: string;
  try {
    filePath = resolveSafeStoragePath("videos", video.outputPath);
  } catch {
    return NextResponse.json({ error: "Invalid video path." }, { status: 400 });
  }

  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "Video file missing on disk." }, { status: 404 });
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const safeName = video.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "nexora-video";
  const range = req.headers.get("range");
  const isDownload = req.nextUrl.searchParams.get("download") === "1";

  const baseHeaders: Record<string, string> = {
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=300",
    ...(isDownload ? { "Content-Disposition": `attachment; filename="${safeName}.mp4"` } : {}),
  };

  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    if (match) {
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(Number.parseInt(match[2], 10), fileSize - 1) : fileSize - 1;
      if (start >= 0 && start <= end && end < fileSize) {
        const chunk = fs.readFileSync(filePath).subarray(start, end + 1);
        return new Response(new Uint8Array(chunk), {
          status: 206,
          headers: {
            ...baseHeaders,
            "Content-Range": `bytes ${start}-${end}/${fileSize}`,
            "Content-Length": String(chunk.byteLength),
          },
        });
      }
    }
  }

  const buf = fs.readFileSync(filePath);
  return new Response(new Uint8Array(buf), {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(fileSize),
    },
  });
}
