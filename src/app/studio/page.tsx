import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Bot,
  Code2,
  Database,
  Film,
  Globe,
  MessageSquare,
} from "lucide-react";
import { getRuntimeConfig } from "@/lib/ai/config";
import { checkOllamaHealth } from "@/lib/ai/ollama";
import { checkSearxngHealth } from "@/lib/ai/searxng";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { checkBinary } from "@/lib/video/renderer";
import { StudioShell } from "@/components/StudioShell";

export const dynamic = "force-dynamic";

export default async function StudioPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const config = await getRuntimeConfig();

  const [
    convCount,
    projectCount,
    docCount,
    videoCount,
    agentCount,
    recentChats,
    recentProjects,
    ollama,
    searxng,
    ffmpeg,
    espeak,
  ] = await Promise.all([
    prisma.conversation.count({ where: { userId: user.id } }),
    prisma.project.count({ where: { userId: user.id } }),
    prisma.document.count({ where: { userId: user.id } }),
    prisma.videoProject.count({ where: { userId: user.id } }),
    prisma.agentRun.count({ where: { userId: user.id } }),
    prisma.conversation.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      take: 4,
      select: { id: true, title: true, mode: true, updatedAt: true },
    }),
    prisma.project.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      take: 4,
      select: { id: true, name: true, updatedAt: true, _count: { select: { files: true } } },
    }),
    checkOllamaHealth(config.ollamaBaseUrl, 1500),
    checkSearxngHealth(config.searxngBaseUrl, 1500),
    checkBinary("ffmpeg", ["-version"]),
    checkBinary("espeak-ng", ["--version"]),
  ]);

  const modules = [
    {
      href: "/chat",
      icon: MessageSquare,
      title: "AI Chat & Reasoning",
      desc: "Stream local Ollama models with markdown, code blocks, and saved thread history.",
      stat: `${convCount} thread${convCount === 1 ? "" : "s"}`,
    },
    {
      href: "/chat?mode=SEARCH",
      icon: Globe,
      title: "Grounded Web Search",
      desc: "Query SearXNG with inline source citations and SSRF-safe web research mode.",
      stat: searxng.online ? "SearXNG online" : "Demo fallback ready",
    },
    {
      href: "/builder",
      icon: Code2,
      title: "App Builder & Code Studio",
      desc: "Generate multi-file web apps, preview in an isolated iframe, and export as ZIP.",
      stat: `${projectCount} project${projectCount === 1 ? "" : "s"}`,
    },
    {
      href: "/video",
      icon: Film,
      title: "Video Studio",
      desc: "Build storyboards, add scene images, synthesize TTS voiceover, and render MP4 via FFmpeg.",
      stat: `${videoCount} video${videoCount === 1 ? "" : "s"}`,
    },
    {
      href: "/knowledge",
      icon: Database,
      title: "Knowledge Base (RAG)",
      desc: "Upload PDF, Markdown, TXT, CSV, or JSON files for local lexical & vector search.",
      stat: `${docCount} doc${docCount === 1 ? "" : "s"}`,
    },
    {
      href: "/agent",
      icon: Bot,
      title: "Autonomous Agent",
      desc: "Run bounded multi-step tool calls across RAG docs, web search, files, and video.",
      stat: `${agentCount} run${agentCount === 1 ? "" : "s"}`,
    },
  ];

  const runtimeChecks = [
    {
      name: "Ollama LLM Runtime",
      status: ollama.online ? "Online" : "Offline",
      ok: ollama.online,
      detail: ollama.online
        ? `${ollama.models.length} model(s) · ${ollama.latencyMs}ms`
        : "Using labeled demo fallback until started",
    },
    {
      name: "SearXNG Web Search",
      status: searxng.online ? "Online" : "Offline",
      ok: searxng.online,
      detail: searxng.online
        ? `Ready · ${searxng.latencyMs}ms`
        : "Configure via Docker Compose or Settings",
    },
    {
      name: "FFmpeg Video Encoder",
      status: ffmpeg.available ? "Ready" : "Missing",
      ok: ffmpeg.available,
      detail: ffmpeg.available
        ? ffmpeg.version?.slice(0, 38) || "Installed"
        : "Install ffmpeg to enable MP4 export",
    },
    {
      name: "espeak-ng Local TTS",
      status: espeak.available ? "Ready" : "Missing",
      ok: espeak.available,
      detail: espeak.available
        ? espeak.version?.slice(0, 38) || "Installed"
        : "Optional narration engine",
    },
  ];

  return (
    <StudioShell
      user={user}
      title="Studio Home"
      subtitle={`Signed in as ${user.name} · Self-hosted workspace`}
      actions={
        <Link href="/chat" className="nx-btn-primary">
          <MessageSquare className="h-4 w-4" />
          <span className="hidden sm:inline">New Chat</span>
        </Link>
      }
    >
      <div className="space-y-6">
        {!ollama.online && (
          <div
            className="flex flex-col items-start justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center"
            style={{
              background: "var(--warn-soft)",
              borderColor: "rgba(245,158,11,0.3)",
            }}
          >
            <div className="text-sm">
              <strong style={{ color: "var(--warn)" }}>Offline Demo Fallback Active:</strong>{" "}
              <span style={{ color: "var(--text-primary)" }}>
                Ollama is not reachable at the configured local endpoint. FFmpeg video rendering,
                Knowledge Base RAG, App Builder sandbox, and ZIP export all run locally right now;
                LLM &amp; search responses are clearly labeled as Demo Mode until Ollama/SearXNG start.
              </span>
            </div>
            <Link href="/settings" className="nx-btn-secondary shrink-0">
              Service Settings
            </Link>
          </div>
        )}

        {/* Runtime Status Row */}
        <section aria-label="Local service health">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {runtimeChecks.map((item) => (
              <div key={item.name} className="nx-panel p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium">{item.name}</span>
                  <span
                    className="nx-badge"
                    style={{
                      background: item.ok ? "var(--ok-soft)" : "var(--warn-soft)",
                      color: item.ok ? "var(--ok)" : "var(--warn)",
                    }}
                  >
                    {item.status}
                  </span>
                </div>
                <p
                  className="mt-2 truncate font-mono text-[11.5px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Core Modules Grid */}
        <section aria-label="Workspace modules" className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
            Workspaces
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {modules.map(({ href, icon: Icon, title, desc, stat }) => (
              <Link
                key={title}
                href={href}
                className="nx-panel group flex flex-col justify-between p-5 transition-colors hover:border-[var(--border-strong)]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div
                      className="flex h-9 w-9 items-center justify-center rounded-lg border"
                      style={{
                        background: "var(--bg-elevated)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--accent-bright)",
                      }}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <span className="text-xs font-mono" style={{ color: "var(--text-muted)" }}>
                      {stat}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-[15px] font-semibold tracking-tight">{title}</h3>
                    <p
                      className="mt-1.5 text-[13px] leading-relaxed"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {desc}
                    </p>
                  </div>
                </div>
                <div
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium"
                  style={{ color: "var(--accent-bright)" }}
                >
                  Open workspace
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Recent Activity */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="nx-panel p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Recent Conversations</h2>
              <Link href="/chat" className="text-xs hover:underline" style={{ color: "var(--accent-bright)" }}>
                View all
              </Link>
            </div>
            {recentChats.length === 0 ? (
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                No conversations yet. Start your first thread in AI Chat.
              </p>
            ) : (
              <ul className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {recentChats.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 py-2.5">
                    <Link
                      href={`/chat?id=${c.id}`}
                      className="min-w-0 truncate text-sm hover:underline"
                    >
                      {c.title}
                    </Link>
                    <span className="nx-badge shrink-0" style={{ background: "var(--bg-elevated)", color: "var(--text-secondary)" }}>
                      {c.mode}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="nx-panel p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Recent App Builder Projects</h2>
              <Link href="/builder" className="text-xs hover:underline" style={{ color: "var(--accent-bright)" }}>
                View all
              </Link>
            </div>
            {recentProjects.length === 0 ? (
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                No projects yet. Create your first interactive app in Builder.
              </p>
            ) : (
              <ul className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {recentProjects.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 py-2.5">
                    <Link
                      href={`/builder?projectId=${p.id}`}
                      className="min-w-0 truncate text-sm hover:underline"
                    >
                      {p.name}
                    </Link>
                    <span className="shrink-0 font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                      {p._count.files} files
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </StudioShell>
  );
}
