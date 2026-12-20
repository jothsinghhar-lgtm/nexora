import { redirect } from "next/navigation";
import { getRuntimeConfig } from "@/lib/ai/config";
import { checkOllamaHealth } from "@/lib/ai/ollama";
import { getCurrentUser } from "@/lib/auth";
import { DEFAULT_MODELS, type ConversationMode } from "@/lib/constants";
import { ChatWorkspace } from "@/components/ChatWorkspace";

export const dynamic = "force-dynamic";

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; mode?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const config = await getRuntimeConfig();
  const ollama = await checkOllamaHealth(config.ollamaBaseUrl, 1200);
  const availableModels = Array.from(
    new Set([
      ...ollama.models.map((m) => m.name),
      config.defaultChatModel,
      ...DEFAULT_MODELS,
    ])
  );

  const initialMode: ConversationMode =
    params.mode === "SEARCH" || params.mode === "RAG" ? params.mode : "CHAT";

  return (
    <ChatWorkspace
      user={user}
      initialConversationId={params.id || null}
      initialMode={initialMode}
      defaultModel={config.defaultChatModel}
      models={availableModels}
      ollamaOnline={ollama.online}
    />
  );
}
