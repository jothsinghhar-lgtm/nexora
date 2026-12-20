import { NextRequest, NextResponse } from "next/server";
import { requireApiUser, verifySameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { inferLanguageFromPath, normalizeProjectPath } from "@/lib/safe-path";
import { saveProjectFileSchema } from "@/lib/validators";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originErr = verifySameOrigin(req);
  if (originErr) return originErr;

  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id, userId: auth.user.id },
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = saveProjectFileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  let safePath: string;
  try {
    safePath = normalizeProjectPath(parsed.data.path);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid file path." },
      { status: 400 }
    );
  }

  const file = await prisma.projectFile.upsert({
    where: { projectId_path: { projectId: id, path: safePath } },
    update: {
      content: parsed.data.content,
      language: inferLanguageFromPath(safePath),
    },
    create: {
      projectId: id,
      path: safePath,
      content: parsed.data.content,
      language: inferLanguageFromPath(safePath),
    },
  });

  await prisma.project.update({ where: { id }, data: { updatedAt: new Date() } });
  return NextResponse.json({ file });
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
  const project = await prisma.project.findFirst({
    where: { id, userId: auth.user.id },
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const rawPath = req.nextUrl.searchParams.get("path") || "";
  let safePath: string;
  try {
    safePath = normalizeProjectPath(rawPath);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid file path." },
      { status: 400 }
    );
  }

  await prisma.projectFile.deleteMany({
    where: { projectId: id, path: safePath },
  });
  return NextResponse.json({ ok: true });
}
