import { NextRequest, NextResponse } from "next/server";
import { requireApiUser, verifySameOrigin } from "@/lib/auth";
import { getProjectTemplate } from "@/lib/builder/templates";
import { prisma } from "@/lib/db";
import { createProjectSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const projects = await prisma.project.findMany({
    where: { userId: auth.user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      _count: { select: { files: true } },
    },
  });

  return NextResponse.json({ projects });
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

  const parsed = createProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const starterFiles = getProjectTemplate(parsed.data.template, parsed.data.name);

  const project = await prisma.project.create({
    data: {
      userId: auth.user.id,
      name: parsed.data.name,
      description: parsed.data.description,
      framework: "html-js",
      files: {
        create: starterFiles,
      },
    },
    include: {
      files: { orderBy: { path: "asc" } },
    },
  });

  return NextResponse.json({ project }, { status: 201 });
}
