"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  Check,
  Copy,
  Database,
  ExternalLink,
  Globe,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Square,
  Trash2,
} from "lucide-react";
import { PROMPT_TEMPLATES, type ConversationMode } from "@/lib/constants";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { StudioShell, type ShellUser } from "./StudioShell";

interface ConversationItem {
  id: string;
  title: string;
  mode: ConversationMode;
  model: string;
  updatedAt: string;
  _count?: { messages: number };
}

interface CitationItem {
  title: string;
  url: string;
  snippet: string;
  engine: string;
}

interface RagMetaItem {
  documentId: string;
  title: string;
  score: number;
  matchMode: string;
  excerpt: string;
}

interface MessageMeta {
  providerSource?: "ollama" | "cloud" | "demo";
  searchSource?: "searxng" | "demo" | null;
  model?: string;
  latencyMs?: number;
  citations?: CitationItem[];
  ragMatches?: RagMetaItem[];
}

interface MessageItem {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  metaJson?: string | null;
  createdAt?: string;
}

function parseMeta(raw: string | null | undefined): MessageMeta | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as MessageMeta;
  } catch {
    return null;
  }
}

export function ChatWorkspace({
  user,
  initialConversationId,
  initialMode,
  defaultModel,
  models,
  ollamaOnline,
}: {
  user: ShellUser;
  initialConversationId: string | null;
  initialMode: ConversationMode;
  defaultModel: string;
  models: string[];
  ollamaOnline: boolean;
}) {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(initialConversationId);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [mode, setMode] = useState<ConversationMode>(initialMode);
  const [model, setModel] = useState(defaultModel);
  const [input, setInput] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSidebar, setShowSidebar] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isNearBottomRef = useRef(true);
  const tempSeqRef = useRef(0);

  const loadConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/conversations", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { conversations: ConversationItem[] };
      setConversations(data.conversations || []);
      setActiveId((prev) => {
        if (prev && data.conversations.some((c) => c.id === prev)) return prev;
        return prev ?? data.conversations[0]?.id ?? null;
      });
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!activeId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/conversations/${activeId}`, { cache: "no-store" });
        if (!res.ok) throw new Error("Could not load conversation.");
        const data = (await res.json()) as {
          conversation: { messages: MessageItem[]; mode: ConversationMode; model: string };
        };
        if (cancelled) return;
        setMessages(data.conversation.messages || []);
        setMode(data.conversation.mode || "CHAT");
        setModel(data.conversation.model || defaultModel);
        setError(null);
      } catch (err: unknown) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load thread.");
      } finally {
        if (!cancelled) setLoadingThread(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeId, defaultModel]);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 120;
    isNearBottomRef.current = nearBottom;
    setShowScrollBtn(!nearBottom && messages.length > 0);
  }, [messages.length]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    isNearBottomRef.current = true;
    setShowScrollBtn(false);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || !isNearBottomRef.current) return;
    if (streaming) {
      el.scrollTop = el.scrollHeight;
    } else {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, streaming]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const stopStreaming = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  };

  const copyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(id);
      setTimeout(() => setCopiedMsgId((prev) => (prev === id ? null : prev)), 1600);
    } catch {
      // Ignore clipboard failures in restricted contexts.
    }
  };

  const createConversation = async (overrideMode?: ConversationMode): Promise<string | null> => {
    setError(null);
    const res = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "New Conversation",
        mode: overrideMode || mode,
        model,
      }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error || "Could not create conversation.");
      return null;
    }
    const data = (await res.json()) as { conversation: ConversationItem };
    setConversations((prev) => [data.conversation, ...prev]);
    setActiveId(data.conversation.id);
    setMessages([]);
    setShowSidebar(false);
    return data.conversation.id;
  };

  const deleteConversation = async (id: string) => {
    const res = await fetch(`/api/conversations/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) {
      setActiveId(null);
      setMessages([]);
    }
  };

  const sendMessage = async (promptOverride?: string, modeOverride?: ConversationMode) => {
    const text = (promptOverride ?? input).trim();
    if (!text || streaming) return;
    setError(null);
    const targetMode = modeOverride ?? mode;
    if (modeOverride) setMode(modeOverride);

    let convId = activeId;
    if (!convId) {
      convId = await createConversation(targetMode);
      if (!convId) return;
    }

    tempSeqRef.current += 1;
    const tempSeq = tempSeqRef.current;
    const tempUserId = `tmp-u-${tempSeq}`;
    const tempAsstId = `tmp-a-${tempSeq}`;
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
    setStreaming(true);
    isNearBottomRef.current = true;
    setShowScrollBtn(false);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setMessages((prev) => [
      ...prev,
      { id: tempUserId, role: "user", content: text },
      { id: tempAsstId, role: "assistant", content: "" },
    ]);

    try {
      const res = await fetch(`/api/conversations/${convId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text, mode: targetMode, model }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `Request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          let evt: {
            type: "meta" | "delta" | "done" | "error";
            text?: string;
            error?: string;
            providerSource?: "ollama" | "cloud" | "demo";
            searchSource?: "searxng" | "demo" | null;
            model?: string;
            citations?: CitationItem[];
            ragMatches?: RagMetaItem[];
            title?: string;
            meta?: MessageMeta;
            messageId?: string;
          };
          try {
            evt = JSON.parse(trimmed) as typeof evt;
          } catch {
            continue;
          }

          if (evt.type === "meta") {
            const incomingMeta: MessageMeta = {
              providerSource: evt.providerSource,
              searchSource: evt.searchSource,
              model: evt.model,
              citations: evt.citations,
              ragMatches: evt.ragMatches,
            };
            if (evt.title) {
              setConversations((prev) =>
                prev.map((c) => (c.id === convId ? { ...c, title: evt.title!, mode: targetMode } : c))
              );
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAsstId ? { ...m, metaJson: JSON.stringify(incomingMeta) } : m
              )
            );
          } else if (evt.type === "delta" && evt.text) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAsstId ? { ...m, content: m.content + evt.text } : m
              )
            );
          } else if (evt.type === "done") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAsstId
                  ? {
                      ...m,
                      id: evt.messageId || m.id,
                      metaJson: evt.meta ? JSON.stringify(evt.meta) : m.metaJson,
                    }
                  : m
              )
            );
          } else if (evt.type === "error") {
            throw new Error(evt.error || "Stream error occurred.");
          }
        }
      }

      void loadConversations();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        // User stopped generation intentionally.
        void loadConversations();
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to send message.");
      setMessages((prev) => prev.filter((m) => m.id !== tempAsstId || m.content.length > 0));
    } finally {
      abortControllerRef.current = null;
      setStreaming(false);
    }
  };

  return (
    <StudioShell
      user={user}
      title="AI Chat & Grounded Search"
      subtitle={
        ollamaOnline
          ? "Connected to live Ollama runtime"
          : "Ollama offline — labeled demo fallback enabled"
      }
      fullBleed
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="nx-btn-secondary md:hidden"
            onClick={() => setShowSidebar((v) => !v)}
          >
            Threads
          </button>
          <button
            type="button"
            className="nx-btn-primary"
            onClick={() => void createConversation()}
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">New Thread</span>
          </button>
        </div>
      }
    >
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {showSidebar && (
          <div
            className="fixed inset-0 z-10 bg-black/50 md:hidden"
            aria-hidden="true"
            onClick={() => setShowSidebar(false)}
          />
        )}
        {/* Conversation history pane */}
        <aside
          className={`${
            showSidebar ? "flex" : "hidden"
          } absolute inset-y-0 left-0 z-20 w-72 flex-col border-r md:static md:flex`}
          style={{
            background: "var(--bg-sidebar)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div
            className="border-b px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider"
            style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}
          >
            Saved Threads ({conversations.length})
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {loadingList ? (
              <div className="p-3 text-xs" style={{ color: "var(--text-muted)" }}>
                Loading conversations…
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-3 text-xs" style={{ color: "var(--text-muted)" }}>
                No threads yet. Send a message to start.
              </div>
            ) : (
              conversations.map((conv) => {
                const isActive = conv.id === activeId;
                return (
                  <div
                    key={conv.id}
                    className="group flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-sm transition-colors"
                    style={{
                      background: isActive ? "var(--bg-elevated)" : "transparent",
                      color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (conv.id !== activeId) {
                          setLoadingThread(true);
                          setActiveId(conv.id);
                        }
                        setShowSidebar(false);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-[13px] font-medium">{conv.title}</div>
                      <div className="mt-0.5 text-[11px]" style={{ color: "var(--text-muted)" }}>
                        {conv.mode} · {conv.model.split(":")[0]}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteConversation(conv.id)}
                      className="rounded p-1 opacity-60 transition hover:opacity-100"
                      aria-label={`Delete ${conv.title}`}
                      style={{ color: "var(--text-muted)" }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Main chat area */}
        <section className="flex min-w-0 flex-1 flex-col">
          {/* Controls toolbar */}
          <div
            className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5"
            style={{
              background: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-center gap-1 rounded-lg p-0.5" style={{ background: "var(--bg-canvas)", border: "1px solid var(--border-subtle)" }}>
              {(
                [
                  { id: "CHAT", label: "Chat", icon: MessageSquare },
                  { id: "SEARCH", label: "Web Search", icon: Globe },
                  { id: "RAG", label: "RAG Docs", icon: Database },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMode(tab.id)}
                    className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors"
                    style={{
                      background: active ? "var(--accent-soft)" : "transparent",
                      color: active ? "var(--accent-bright)" : "var(--text-secondary)",
                    }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="chat-model-select" className="text-xs" style={{ color: "var(--text-muted)" }}>
                Model
              </label>
              <select
                id="chat-model-select"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="nx-input !w-auto !py-1 !text-xs font-mono"
              >
                {models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Messages scroll region */}
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto px-4 py-6 sm:px-8"
          >
            <div className="mx-auto max-w-3xl space-y-6">
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border px-4 py-3 text-sm"
                  style={{
                    background: "var(--danger-soft)",
                    borderColor: "rgba(239,68,68,0.3)",
                    color: "#fca5a5",
                  }}
                >
                  {error}
                </div>
              )}

              {loadingThread ? (
                <div className="flex items-center gap-2 py-12 text-sm" style={{ color: "var(--text-muted)" }}>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading conversation…
                </div>
              ) : messages.length === 0 ? (
                <div className="space-y-6 py-8">
                  <div className="space-y-2">
                    <h2 className="text-xl font-semibold tracking-tight">
                      What would you like to work on?
                    </h2>
                    <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                      Switch between standard local chat, SearXNG web-cited research, and RAG over your uploaded documents.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {PROMPT_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => void sendMessage(tpl.prompt, tpl.mode)}
                        className="nx-panel p-4 text-left transition-colors hover:border-[var(--border-strong)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13.5px] font-semibold">{tpl.label}</span>
                          <span
                            className="nx-badge"
                            style={{ background: "var(--bg-elevated)", color: "var(--text-muted)" }}
                          >
                            {tpl.mode}
                          </span>
                        </div>
                        <p
                          className="mt-1.5 line-clamp-2 text-xs leading-relaxed"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {tpl.prompt}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => {
                  const meta = parseMeta(msg.metaJson);
                  const isUser = msg.role === "user";
                  return (
                    <article
                      key={msg.id}
                      className={`flex flex-col gap-2 ${isUser ? "items-end" : "items-start"}`}
                    >
                      <div className="flex items-center gap-2 text-[11px]" style={{ color: "var(--text-muted)" }}>
                        <span className="font-semibold uppercase tracking-wider">
                          {isUser ? user.name : "Nexora"}
                        </span>
                        {!isUser && meta?.providerSource && (
                          <span
                            className="nx-badge !py-0 !text-[10.5px]"
                            style={{
                              background:
                                meta.providerSource === "ollama" || meta.providerSource === "cloud"
                                  ? "var(--ok-soft)"
                                  : "var(--warn-soft)",
                              color:
                                meta.providerSource === "ollama" || meta.providerSource === "cloud"
                                  ? "var(--ok)"
                                  : "var(--warn)",
                            }}
                          >
                            {meta.providerSource === "ollama"
                              ? `Ollama · ${meta.model || model}`
                              : meta.providerSource === "cloud"
                              ? "Nexora Cloud"
                              : "Demo Fallback"}
                          </span>
                        )}
                        {!isUser && msg.content && (
                          <button
                            type="button"
                            onClick={() => void copyMessage(msg.id, msg.content)}
                            className="ml-auto inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition hover:opacity-80"
                            style={{ color: "var(--text-muted)" }}
                            aria-label="Copy response"
                          >
                            {copiedMsgId === msg.id ? (
                              <>
                                <Check className="h-3 w-3" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Copy
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      <div
                        className={`max-w-full rounded-xl border px-4 py-3 ${
                          isUser ? "sm:max-w-[82%]" : "w-full"
                        }`}
                        style={{
                          background: isUser ? "var(--bg-elevated)" : "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                        }}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap text-[14px] leading-relaxed">
                            {msg.content}
                          </p>
                        ) : msg.content ? (
                          <MarkdownRenderer content={msg.content} />
                        ) : (
                          <div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Generating…
                          </div>
                        )}
                      </div>

                      {/* Search Citations */}
                      {!isUser && meta?.citations && meta.citations.length > 0 && (
                        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
                          {meta.citations.map((c, idx) => (
                            <a
                              key={`${msg.id}-cite-${idx}`}
                              href={c.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="nx-panel flex items-start justify-between gap-2 p-2.5 text-xs transition hover:border-[var(--border-strong)]"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-medium">
                                  [{idx + 1}] {c.title}
                                </div>
                                <div className="mt-0.5 line-clamp-2" style={{ color: "var(--text-muted)" }}>
                                  {c.snippet}
                                </div>
                              </div>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--text-muted)" }} />
                            </a>
                          ))}
                        </div>
                      )}

                      {/* RAG Matches */}
                      {!isUser && meta?.ragMatches && meta.ragMatches.length > 0 && (
                        <div className="flex w-full flex-wrap gap-2">
                          {meta.ragMatches.map((rm, idx) => (
                            <div
                              key={`${msg.id}-rag-${idx}`}
                              className="nx-badge"
                              style={{
                                background: "var(--accent-soft)",
                                color: "var(--accent-bright)",
                              }}
                              title={rm.excerpt}
                            >
                              Doc: {rm.title} ({Math.round(rm.score * 100)}%)
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })
              )}
              <div ref={endRef} />
            </div>
          </div>

          {/* Composer */}
          <div
            className="relative border-t px-4 py-3 sm:px-8"
            style={{
              background: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            {showScrollBtn && (
              <button
                type="button"
                onClick={() => scrollToBottom("smooth")}
                className="absolute -top-11 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium shadow-md transition hover:opacity-90"
                style={{
                  background: "var(--bg-elevated)",
                  borderColor: "var(--border-strong)",
                  color: "var(--text-primary)",
                }}
                aria-label="Scroll to bottom"
              >
                <ArrowDown className="h-3.5 w-3.5" />
                Jump to latest
              </button>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (streaming) {
                  stopStreaming();
                } else {
                  void sendMessage();
                }
              }}
              className="mx-auto flex max-w-3xl items-end gap-2"
            >
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  const el = e.target;
                  el.style.height = "auto";
                  el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (!streaming) void sendMessage();
                  }
                }}
                placeholder={
                  mode === "SEARCH"
                    ? "Ask a web research question…"
                    : mode === "RAG"
                    ? "Ask a question about your uploaded documents…"
                    : "Message Nexora… (Enter to send, Shift+Enter for newline)"
                }
                aria-label="Chat message prompt"
                className="nx-input max-h-40 min-h-[42px] flex-1 resize-none overflow-y-auto"
              />
              {streaming ? (
                <button
                  type="button"
                  onClick={stopStreaming}
                  className="nx-btn-secondary h-[42px] shrink-0 px-4"
                  aria-label="Stop generating"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="nx-btn-primary h-[42px] shrink-0 px-4"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              )}
            </form>
          </div>
        </section>
      </div>
    </StudioShell>
  );
}
