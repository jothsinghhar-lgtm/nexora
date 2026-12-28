import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateNexora1Nano } from "@/lib/ai/nexora1-local";

const requestSchema = z.object({
  model: z.string().max(100).optional(),
  stream: z.boolean().optional().default(true),
  messages: z
    .array(
      z.object({
        role: z.enum(["system", "user", "assistant"]),
        content: z.string().min(1).max(20_000),
      })
    )
    .min(1)
    .max(30),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const lastUser = [...parsed.data.messages].reverse().find((m) => m.role === "user");
  const prompt = (lastUser?.content || "Hello").slice(-300);

  const selectedModel =
    parsed.data.model === "nexora-1-tiny" ? "nexora-1-tiny" : "nexora-1-nano";

  try {
    const reply = await generateNexora1Nano(prompt, 40, { modelId: selectedModel });

    if (!parsed.data.stream) {
      return NextResponse.json({
        id: `${selectedModel}-${Date.now()}`,
        object: "chat.completion",
        model: selectedModel,
        choices: [
          {
            index: 0,
            finish_reason: "stop",
            message: { role: "assistant", content: reply },
          },
        ],
      });
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        const chunk = JSON.stringify({
          id: `nexora-1-nano-${Date.now()}`,
          object: "chat.completion.chunk",
          model: "nexora-1-nano",
          choices: [{ index: 0, delta: { content: reply }, finish_reason: null }],
        });
        controller.enqueue(encoder.encode(`data: ${chunk}\n\n`));
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "NEXORA-1 Nano inference failed on the server." },
      { status: 500 }
    );
  }
}
