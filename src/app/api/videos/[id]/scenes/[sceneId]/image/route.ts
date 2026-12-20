import fs from "node:fs";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser, verifySameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { resolveSafeStoragePath } from "@/lib/safe-path";

const ALLOWED_IMAGE_TYPES = new Map<string, string>([
  ["image/png", ".png"],
  ["image/jpeg", ".jpg"],
  ["image/webp", ".webp"],
]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string; sceneId: string }> }
) {
  const originErr = verifySameOrigin(req);
  if (originErr) return originErr;

  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const { id, sceneId } = await context.params;
  const scene = await prisma.videoScene.findFirst({
    where: {
      id: sceneId,
      videoProjectId: id,
      videoProject: { userId: auth.user.id },
    },
  });

  if (!scene) {
    return NextResponse.json({ error: "Scene not found." }, { status: 404 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Select a PNG, JPG, or WEBP image." }, { status: 400 });
  }

  const ext = ALLOWED_IMAGE_TYPES.get(file.type);
  if (!ext) {
    return NextResponse.json({ error: "Only PNG, JPEG, and WEBP images are supported." }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: "Image must be between 1 byte and 5 MB." }, { status: 400 });
  }

  const filename = `${crypto.randomUUID()}${ext}`;
  const fullPath = resolveSafeStoragePath("scene_images", filename);
  const buffer = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(fullPath, buffer);

  const updated = await prisma.videoScene.update({
    where: { id: sceneId },
    data: { imagePath: filename },
  });

  return NextResponse.json({ scene: updated });
}
