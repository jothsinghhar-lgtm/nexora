import { NextRequest, NextResponse } from "next/server";
import { extractTextFromUpload, indexDocumentForUser } from "@/lib/ai/rag";
import { requireApiUser, verifySameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/db";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const documents = await prisma.document.findMany({
    where: { userId: auth.user.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      filename: true,
      mimeType: true,
      sizeBytes: true,
      chunkCount: true,
      embedMode: true,
      status: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ documents });
}

export async function POST(req: NextRequest) {
  const originErr = verifySameOrigin(req);
  if (originErr) return originErr;

  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data." }, { status: 400 });
  }

  const file = formData.get("file");
  const titleOverride = formData.get("title");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Attach a PDF, TXT, MD, CSV, or JSON file." }, { status: 400 });
  }

  if (file.size === 0) {
    return NextResponse.json({ error: "Uploaded file is empty." }, { status: 400 });
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "File exceeds the 10 MB upload limit." }, { status: 400 });
  }

  const safeFilename = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "document.txt";
  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    const extracted = await extractTextFromUpload(buffer, safeFilename, file.type);
    const title =
      typeof titleOverride === "string" && titleOverride.trim().length > 0
        ? titleOverride.trim()
        : safeFilename.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");

    const doc = await indexDocumentForUser({
      userId: auth.user.id,
      title,
      filename: safeFilename,
      mimeType: extracted.mimeType,
      sizeBytes: file.size,
      text: extracted.text,
    });

    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to index document." },
      { status: 400 }
    );
  }
}
