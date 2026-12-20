import { NextRequest, NextResponse } from "next/server";
import { runAutonomousAgent } from "@/lib/ai/agent";
import { requireApiUser, verifySameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { runAgentSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const runs = await prisma.agentRun.findMany({
    where: { userId: auth.user.id },
    orderBy: { createdAt: "desc" },
    take: 25,
  });

  return NextResponse.json({ runs });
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

  const parsed = runAgentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (parsed.data.projectId) {
    const owned = await prisma.project.findFirst({
      where: { id: parsed.data.projectId, userId: auth.user.id },
      select: { id: true },
    });
    if (!owned) {
      return NextResponse.json({ error: "Linked project not found." }, { status: 404 });
    }
  }

  const run = await runAutonomousAgent({
    userId: auth.user.id,
    goal: parsed.data.goal,
    projectId: parsed.data.projectId ?? null,
    model: parsed.data.model,
    maxSteps: parsed.data.maxSteps,
  });

  return NextResponse.json({ run }, { status: 201 });
}
