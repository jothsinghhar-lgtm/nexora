"use client";

import { useCallback, useEffect, useState } from "react";
import { Database, FileText, Loader2, Search, Trash2, UploadCloud } from "lucide-react";
import { StudioShell, type ShellUser } from "./StudioShell";

interface DocumentItem {
  id: string;
  title: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  chunkCount: number;
  embedMode: string;
  status: string;
  createdAt: string;
}

interface MatchItem {
  chunkId: string;
  documentId: string;
  title: string;
  filename: string;
  chunkIndex: number;
  content: string;
  score: number;
  matchMode: "hybrid" | "lexical";
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function KnowledgeWorkspace({ user }: { user: ShellUser }) {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [titleInput, setTitleInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [matches, setMatches] = useState<MatchItem[] | null>(null);

  const loadDocuments = useCallback(async () => {
    try {
      const res = await fetch("/api/documents", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { documents: DocumentItem[] };
      setDocuments(data.documents || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (titleInput.trim()) fd.append("title", titleInput.trim());

      const res = await fetch("/api/documents", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { document?: DocumentItem; error?: string };
      if (!res.ok || !data.document) {
        setError(data.error || "Document upload failed.");
        return;
      }
      setDocuments((prev) => [data.document!, ...prev]);
      setTitleInput("");
      setNotice(
        `Indexed "${data.document.title}" into ${data.document.chunkCount} chunk(s) (${data.document.embedMode}).`
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    if (matches) setMatches(matches.filter((m) => m.documentId !== id));
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const res = await fetch("/api/documents/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim(), topK: 6 }),
      });
      const data = (await res.json().catch(() => ({}))) as { matches?: MatchItem[]; error?: string };
      if (!res.ok) {
        setError(data.error || "Search failed.");
        return;
      }
      setMatches(data.matches || []);
    } finally {
      setSearching(false);
    }
  };

  return (
    <StudioShell
      user={user}
      title="Knowledge Base (RAG)"
      subtitle="Upload PDF, Markdown, TXT, CSV, or JSON files for local chunking & hybrid retrieval"
    >
      <div className="space-y-6">
        {error && (
          <div
            role="alert"
            className="rounded-lg border px-4 py-2.5 text-sm"
            style={{
              background: "var(--danger-soft)",
              borderColor: "rgba(239,68,68,0.3)",
              color: "#fca5a5",
            }}
          >
            {error}
          </div>
        )}
        {notice && (
          <div
            className="rounded-lg border px-4 py-2.5 text-sm"
            style={{
              background: "var(--ok-soft)",
              borderColor: "rgba(16,185,129,0.3)",
              color: "var(--ok)",
            }}
          >
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Upload Panel */}
          <section className="nx-panel p-5 space-y-4 lg:col-span-5 h-fit">
            <h2 className="text-sm font-semibold">Index New Document</h2>
            <div className="space-y-1.5">
              <label htmlFor="doc-title" className="block text-xs font-medium">
                Optional Display Title
              </label>
              <input
                id="doc-title"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="Architecture Notes v2"
                className="nx-input"
              />
            </div>
            <label
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center transition hover:border-[var(--accent)]"
              style={{ borderColor: "var(--border-strong)", background: "var(--bg-canvas)" }}
            >
              {uploading ? (
                <Loader2 className="h-7 w-7 animate-spin" style={{ color: "var(--accent-bright)" }} />
              ) : (
                <UploadCloud className="h-7 w-7" style={{ color: "var(--accent-bright)" }} />
              )}
              <span className="text-sm font-medium">
                {uploading ? "Extracting & indexing…" : "Select PDF, TXT, MD, CSV, or JSON"}
              </span>
              <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                Max 10 MB · Stored privately in your local SQLite DB
              </span>
              <input
                type="file"
                accept=".pdf,.txt,.md,.markdown,.csv,.json"
                className="hidden"
                disabled={uploading}
                onChange={(e) => {
                  void handleUpload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </section>

          {/* Search Tester */}
          <section className="nx-panel p-5 space-y-4 lg:col-span-7">
            <h2 className="text-sm font-semibold">Test Retrieval Query</h2>
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search across indexed chunks (e.g., security, Docker, FFmpeg)…"
                className="nx-input flex-1"
                required
              />
              <button type="submit" disabled={searching} className="nx-btn-primary shrink-0">
                {searching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Search
              </button>
            </form>

            {matches === null ? (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                Uses Ollama vector embeddings when online and falls back seamlessly to deterministic lexical scoring when offline.
              </p>
            ) : matches.length === 0 ? (
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                No matching chunks found for that query.
              </p>
            ) : (
              <div className="space-y-3">
                {matches.map((m) => (
                  <div
                    key={m.chunkId}
                    className="rounded-lg border p-3.5 space-y-1.5"
                    style={{ borderColor: "var(--border-subtle)", background: "var(--bg-canvas)" }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold">
                        {m.title} · Chunk #{m.chunkIndex + 1}
                      </span>
                      <span
                        className="nx-badge"
                        style={{ background: "var(--accent-soft)", color: "var(--accent-bright)" }}
                      >
                        {Math.round(m.score * 100)}% ({m.matchMode})
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                      {m.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Indexed Documents List */}
        <section className="nx-panel overflow-hidden">
          <div
            className="flex items-center justify-between border-b px-5 py-3.5"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <h2 className="text-sm font-semibold">Indexed Documents ({documents.length})</h2>
          </div>
          {loading ? (
            <div className="flex items-center gap-2 p-6 text-sm" style={{ color: "var(--text-muted)" }}>
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading documents…
            </div>
          ) : documents.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-10 text-center">
              <Database className="h-8 w-8" style={{ color: "var(--text-muted)" }} />
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                No documents uploaded yet. Add a markdown or PDF note above to power RAG chat.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead style={{ background: "var(--bg-elevated)", color: "var(--text-muted)" }}>
                  <tr className="text-xs">
                    <th className="px-5 py-2.5 font-medium">Document</th>
                    <th className="px-4 py-2.5 font-medium">Chunks</th>
                    <th className="px-4 py-2.5 font-medium">Index Mode</th>
                    <th className="px-4 py-2.5 font-medium">Size</th>
                    <th className="px-5 py-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                  {documents.map((doc) => (
                    <tr key={doc.id}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <FileText className="h-4 w-4 shrink-0" style={{ color: "var(--accent-bright)" }} />
                          <div className="min-w-0">
                            <div className="truncate font-medium">{doc.title}</div>
                            <div className="truncate font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                              {doc.filename}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{doc.chunkCount}</td>
                      <td className="px-4 py-3">
                        <span
                          className="nx-badge"
                          style={{
                            background: doc.embedMode === "ollama" ? "var(--ok-soft)" : "var(--bg-elevated)",
                            color: doc.embedMode === "ollama" ? "var(--ok)" : "var(--text-secondary)",
                          }}
                        >
                          {doc.embedMode}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--text-secondary)" }}>
                        {formatSize(doc.sizeBytes)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDelete(doc.id)}
                          className="nx-btn-ghost !p-1.5"
                          aria-label={`Delete ${doc.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </StudioShell>
  );
}
