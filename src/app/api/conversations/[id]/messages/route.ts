import { NextRequest, NextResponse } from "next/server";
import { getRuntimeConfig } from "@/lib/ai/config";
import { buildDemoChatResponse, buildDemoSearchResults } from "@/lib/ai/demo-fallback";
import {
  buildOpenRouterHeaders,
  getOpenRouterServerKey,
  resolveUpstreamModel,
} from "@/lib/ai/nexora-cloud";
import { checkOllamaHealth, ollamaChatStream, type ChatTurn } from "@/lib/ai/ollama";
import { searchUserDocuments, type RagMatch } from "@/lib/ai/rag";
import { checkSearxngHealth, searxngSearch, type SearchResult } from "@/lib/ai/searxng";
import { requireApiUser, verifySameOrigin } from "@/lib/auth";
import type { ConversationMode } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { sendMessageSchema } from "@/lib/validators";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originErr = verifySameOrigin(req);
  if (originErr) return originErr;

  const auth = await requireApiUser(req);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const conversation = await prisma.conversation.findFirst({
    where: { id, userId: auth.user.id },
    include: {
      messages: { orderBy: { createdAt: "asc" }, take: 24 },
    },
  });
  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = sendMessageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const config = await getRuntimeConfig();
  const mode = (parsed.data.mode || conversation.mode || "CHAT") as ConversationMode;
  const model = parsed.data.model || conversation.model || config.defaultChatModel;
  const userContent = parsed.data.content;

  // Save user message immediately.
  const userMsg = await prisma.message.create({
    data: {
      conversationId: id,
      role: "user",
      content: userContent,
    },
  });

  // Update title from first message when still default.
  const nextTitle =
    conversation.messages.length === 0 &&
    (conversation.title === "New Conversation" || !conversation.title)
      ? userContent.replace(/\s+/g, " ").slice(0, 64)
      : conversation.title;

  await prisma.conversation.update({
    where: { id },
    data: { title: nextTitle, mode, model, updatedAt: new Date() },
  });

  const startedAt = Date.now();
  let citations: SearchResult[] = [];
  let ragMatches: RagMatch[] = [];
  let searchSource: "searxng" | "demo" | null = null;

  if (mode === "SEARCH") {
    const searxHealth = await checkSearxngHealth(config.searxngBaseUrl, 2000);
    if (searxHealth.online) {
      try {
        citations = await searxngSearch(config.searxngBaseUrl, userContent, 5);
        searchSource = "searxng";
      } catch {
        if (config.demoFallbackEnabled) {
          citations = buildDemoSearchResults(userContent);
          searchSource = "demo";
        }
      }
    } else if (config.demoFallbackEnabled) {
      citations = buildDemoSearchResults(userContent);
      searchSource = "demo";
    }
  }

  if (mode === "RAG") {
    ragMatches = await searchUserDocuments(auth.user.id, userContent, 5);
  }

  const ollamaHealth = await checkOllamaHealth(config.ollamaBaseUrl, 2000);
  const canUseOllama = ollamaHealth.online;
  const cloudApiKey = getOpenRouterServerKey();
  const canUseCloud = !canUseOllama && cloudApiKey.length > 0;

  if (!canUseOllama && !canUseCloud && !config.demoFallbackEnabled) {
    return NextResponse.json(
      {
        error:
          "Neither Ollama nor Nexora Cloud is configured, and Demo Fallback Mode is disabled.",
        userMessage: userMsg,
      },
      { status: 503 }
    );
  }

  // Construct system prompt with live web search or RAG context.
  const systemParts: string[] = [
    conversation.systemPrompt.trim() ||
      "You are Nexora, a precise, helpful AI assistant. Format responses cleanly with Markdown.",
  ];

  if (mode === "SEARCH" && citations.length > 0) {
    systemParts.push(
      "Use the following web search results to answer accurately and cite sources inline as [1], [2], etc.:\n" +
        citations
          .map((c, i) => `[${i + 1}] ${c.title} (${c.url})\n${c.snippet}`)
          .join("\n\n")
    );
  }

  if (mode === "RAG" && ragMatches.length > 0) {
    systemParts.push(
      "Answer strictly grounded in the following user documents when relevant, citing document titles:\n" +
        ragMatches
          .map((m, i) => `[Doc ${i + 1}: ${m.title}] ${m.content}`)
          .join("\n\n")
    );
  }

  const turns: ChatTurn[] = [
    { role: "system", content: systemParts.join("\n\n") },
    ...conversation.messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .slice(-14)
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
    { role: "user", content: userContent },
  ];

  const encoder = new TextEncoder();
  const providerSource: "ollama" | "cloud" | "demo" = canUseOllama
    ? "ollama"
    : canUseCloud
      ? "cloud"
      : "demo";

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(JSON.stringify(payload) + "\n"));
      };

      sendEvent({
        type: "meta",
        providerSource,
        searchSource,
        model,
        citations,
        ragMatches: ragMatches.map((m) => ({
          documentId: m.documentId,
          title: m.title,
          score: Number(m.score.toFixed(3)),
          matchMode: m.matchMode,
          excerpt: m.content.slice(0, 220),
        })),
        title: nextTitle,
        userMessageId: userMsg.id,
      });

      let fullText = "";

      try {
        if (canUseOllama) {
          for await (const chunk of ollamaChatStream({
            baseUrl: config.ollamaBaseUrl,
            model,
            messages: turns,
          })) {
            fullText += chunk;
            sendEvent({ type: "delta", text: chunk });
          }
        } else if (canUseCloud) {
          const upstreamModel = resolveUpstreamModel(model);
          const payload: Record<string, unknown> = {
            model: upstreamModel,
            messages: turns,
            stream: true,
          };
          if (mode === "SEARCH" && searchSource !== "searxng") {
            payload.tools = [{ type: "openrouter:web_search" }];
          }

          const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: buildOpenRouterHeaders(cloudApiKey, true),
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(90_000),
          });

          if (!upstream.ok || !upstream.body) {
            throw new Error(`Nexora Cloud error (HTTP ${upstream.status}).`);
          }

          const reader = upstream.body.getReader();
          const decoder = new TextDecoder();
          let sseBuffer = "";
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            sseBuffer += decoder.decode(value, { stream: true });
            const lines = sseBuffer.split("\n");
            sseBuffer = lines.pop() ?? "";
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const raw = trimmed.slice(5).trim();
              if (!raw || raw === "[DONE]") continue;
              try {
                const json = JSON.parse(raw) as {
                  choices?: Array<{
                    delta?: { content?: string };
                  }>;
                };
                const deltaText = json.choices?.[0]?.delta?.content;
                if (deltaText) {
                  fullText += deltaText;
                  sendEvent({ type: "delta", text: deltaText });
                }
              } catch {
                // Skip non-JSON SSE keep-alive lines.
              }
            }
          }
        } else {
          const demoText = buildDemoChatResponse({
            prompt: userContent,
            mode,
            model,
            citations,
            ragSnippets: ragMatches.map((m) => ({
              title: m.title,
              content: m.content,
              score: m.score,
            })),
          });
          // Stream in crisp chunks so UI displays smooth progressive typing.
          const chunks: string[] = [];
          for (let i = 0; i < demoText.length; i += 36) {
            chunks.push(demoText.slice(i, i + 36));
          }
          if (chunks.length === 0) chunks.push(demoText);
          for (const chunk of chunks) {
            fullText += chunk;
            sendEvent({ type: "delta", text: chunk });
            await new Promise((r) => setTimeout(r, 12));
          }
        }

        const meta = {
          providerSource,
          searchSource,
          model,
          latencyMs: Date.now() - startedAt,
          citations,
          ragMatches: ragMatches.map((m) => ({
            documentId: m.documentId,
            title: m.title,
            score: Number(m.score.toFixed(3)),
            matchMode: m.matchMode,
            excerpt: m.content.slice(0, 220),
          })),
        };

        const assistantMsg = await prisma.message.create({
          data: {
            conversationId: id,
            role: "assistant",
            content: fullText,
            metaJson: JSON.stringify(meta),
          },
        });

        sendEvent({
          type: "done",
          messageId: assistantMsg.id,
          meta,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Streaming response failed.";
        sendEvent({ type: "error", error: msg });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
