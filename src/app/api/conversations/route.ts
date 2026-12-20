import { NextRequest, NextResponse } from "next/server";
import { getRuntimeConfig } from "@/lib/ai/config";
import { requireApiUser, verifySameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createConversationSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const conversations = await prisma.conversation.findMany({
    where: { userId: auth.user.id },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      mode: true,
      model: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { messages: true } },
    },
  });

  return NextResponse.json({ conversations });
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

  const parsed = createConversationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const config = await getRuntimeConfig();
  const conversation = await prisma.conversation.create({
    data: {
      userId: auth.user.id,
      title: parsed.data.title || "New Conversation",
      mode: parsed.data.mode,
      model: parsed.data.model || config.defaultChatModel,
      systemPrompt: parsed.data.systemPrompt || "",
    },
  });

  return NextResponse.json({ conversation }, { status: 201 });
}
