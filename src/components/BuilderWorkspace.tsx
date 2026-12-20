"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  FileCode2,
  FolderPlus,
  Loader2,
  Monitor,
  Plus,
  RefreshCw,
  Save,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
} from "lucide-react";
import { StudioShell, type ShellUser } from "./StudioShell";

interface ProjectFileItem {
  id: string;
  path: string;
  content: string;
  language: string;
}

interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  updatedAt: string;
  _count?: { files: number };
}

interface ProjectDetail extends ProjectSummary {
  files: ProjectFileItem[];
}

function buildPreviewSrcDoc(files: ProjectFileItem[]): string {
  const htmlFile =
    files.find((f) => f.path.toLowerCase() === "index.html") ||
    files.find((f) => f.path.toLowerCase().endsWith(".html"));
  if (!htmlFile) {
    return "<html><body style='background:#090d16;color:#94a3b8;font-family:sans-serif;padding:24px'>No index.html found in this project.</body></html>";
  }

  let html = htmlFile.content;
  const cssFiles = files.filter((f) => f.path.toLowerCase().endsWith(".css"));
  const jsFiles = files.filter((f) => f.path.toLowerCase().endsWith(".js"));

  // Inline local CSS references safely so iframe sandbox works offline without host requests.
  for (const css of cssFiles) {
    const escaped = css.path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`<link[^>]*href=["']\\.?\\/?${escaped}["'][^>]*>`, "gi");
    if (regex.test(html)) {
      html = html.replace(regex, `<style>\n${css.content}\n</style>`);
    } else if (!html.includes(css.content)) {
      html = html.replace("</head>", `<style>\n${css.content}\n</style>\n</head>`);
    }
  }

  // Inline local JS references safely.
  for (const js of jsFiles) {
    const escaped = js.path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`<script[^>]*src=["']\\.?\\/?${escaped}["'][^>]*>\\s*</script>`, "gi");
    if (regex.test(html)) {
      html = html.replace(regex, `<script>\n${js.content}\n</script>`);
    } else if (!html.includes(js.content)) {
      html = html.replace("</body>", `<script>\n${js.content}\n</script>\n</body>`);
    }
  }

  return html;
}

export function BuilderWorkspace({
  user,
  initialProjectId,
  defaultCodeModel,
}: {
  user: ShellUser;
  initialProjectId: string | null;
  defaultCodeModel: string;
}) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [activeProject, setActiveProject] = useState<ProjectDetail | null>(null);
  const [activeFilePath, setActiveFilePath] = useState<string>("");
  const [editorContent, setEditorContent] = useState<string>("");
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [genPrompt, setGenPrompt] = useState("");
  const [genNotice, setGenNotice] = useState<{ source: string; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [previewNonce, setPreviewNonce] = useState(0);
  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFileName, setNewFileName] = useState("");
  const [newProjOpen, setNewProjOpen] = useState(false);
  const [newProjName, setNewProjName] = useState("");
  const [newProjTemplate, setNewProjTemplate] = useState<"landing" | "dashboard" | "blank">("landing");

  const loadProject = useCallback(async (projectId: string) => {
    setError(null);
    const res = await fetch(`/api/projects/${projectId}`, { cache: "no-store" });
    if (!res.ok) {
      setError("Could not load selected project.");
      return;
    }
    const data = (await res.json()) as { project: ProjectDetail };
    setActiveProject(data.project);
    const firstFile = data.project.files[0];
    setActiveFilePath(firstFile?.path || "");
    setEditorContent(firstFile?.content || "");
    setDirty(false);
    setPreviewNonce((n) => n + 1);
  }, []);

  const loadProjects = useCallback(async () => {
    try {
      const res = await fetch("/api/projects", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { projects: ProjectSummary[] };
      setProjects(data.projects || []);
      const targetId =
        initialProjectId && data.projects.some((p) => p.id === initialProjectId)
          ? initialProjectId
          : data.projects[0]?.id;
      if (targetId) {
        await loadProject(targetId);
      }
    } finally {
      setLoading(false);
    }
  }, [initialProjectId, loadProject]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const selectFile = (file: ProjectFileItem) => {
    setActiveFilePath(file.path);
    setEditorContent(file.content);
    setDirty(false);
  };

  const handleSaveFile = async () => {
    if (!activeProject || !activeFilePath) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${activeProject.id}/files`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: activeFilePath, content: editorContent }),
      });
      const data = (await res.json().catch(() => ({}))) as { file?: ProjectFileItem; error?: string };
      if (!res.ok || !data.file) {
        setError(data.error || "Failed to save file.");
        return;
      }
      setActiveProject((prev) =>
        prev
          ? {
              ...prev,
              files: prev.files.map((f) => (f.path === data.file!.path ? data.file! : f)),
            }
          : prev
      );
      setDirty(false);
      setPreviewNonce((n) => n + 1);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !newFileName.trim()) return;
    setError(null);
    const res = await fetch(`/api/projects/${activeProject.id}/files`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: newFileName.trim(), content: "" }),
    });
    const data = (await res.json().catch(() => ({}))) as { file?: ProjectFileItem; error?: string };
    if (!res.ok || !data.file) {
      setError(data.error || "Could not create file.");
      return;
    }
    setActiveProject((prev) =>
      prev
        ? {
            ...prev,
            files: [...prev.files.filter((f) => f.path !== data.file!.path), data.file!].sort((a, b) =>
              a.path.localeCompare(b.path)
            ),
          }
        : prev
    );
    setActiveFilePath(data.file.path);
    setEditorContent("");
    setNewFileName("");
    setNewFileOpen(false);
    setDirty(false);
  };

  const handleDeleteFile = async (path: string) => {
    if (!activeProject) return;
    const res = await fetch(
      `/api/projects/${activeProject.id}/files?path=${encodeURIComponent(path)}`,
      { method: "DELETE" }
    );
    if (!res.ok) return;
    const remaining = activeProject.files.filter((f) => f.path !== path);
    setActiveProject({ ...activeProject, files: remaining });
    if (activeFilePath === path) {
      setActiveFilePath(remaining[0]?.path || "");
      setEditorContent(remaining[0]?.content || "");
      setDirty(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjName.trim()) return;
    setError(null);
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newProjName.trim(),
        template: newProjTemplate,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { project?: ProjectDetail; error?: string };
    if (!res.ok || !data.project) {
      setError(data.error || "Could not create project.");
      return;
    }
    setProjects((prev) => [data.project!, ...prev]);
    setActiveProject(data.project);
    setActiveFilePath(data.project.files[0]?.path || "");
    setEditorContent(data.project.files[0]?.content || "");
    setNewProjName("");
    setNewProjOpen(false);
    setDirty(false);
    setPreviewNonce((n) => n + 1);
  };

  const handleDeleteProject = async () => {
    if (!activeProject) return;
    const res = await fetch(`/api/projects/${activeProject.id}`, { method: "DELETE" });
    if (!res.ok) return;
    const nextList = projects.filter((p) => p.id !== activeProject.id);
    setProjects(nextList);
    if (nextList[0]) {
      await loadProject(nextList[0].id);
    } else {
      setActiveProject(null);
      setActiveFilePath("");
      setEditorContent("");
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !genPrompt.trim() || generating) return;
    setGenerating(true);
    setError(null);
    setGenNotice(null);
    try {
      const res = await fetch(`/api/projects/${activeProject.id}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: genPrompt.trim(), model: defaultCodeModel }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        project?: ProjectDetail;
        summary?: string;
        providerSource?: string;
        error?: string;
      };
      if (!res.ok || !data.project) {
        setError(data.error || "Code generation failed.");
        return;
      }
      setActiveProject(data.project);
      const updatedActive =
        data.project.files.find((f) => f.path === activeFilePath) || data.project.files[0];
      setActiveFilePath(updatedActive?.path || "");
      setEditorContent(updatedActive?.content || "");
      setDirty(false);
      setGenPrompt("");
      setGenNotice({
        source: data.providerSource || "demo",
        text: data.summary || "Project files updated.",
      });
      setPreviewNonce((n) => n + 1);
    } finally {
      setGenerating(false);
    }
  };

  const liveFiles = useMemo(() => {
    if (!activeProject) return [];
    return activeProject.files.map((f) =>
      f.path === activeFilePath ? { ...f, content: editorContent } : f
    );
  }, [activeProject, activeFilePath, editorContent]);

  const srcDoc = useMemo(() => buildPreviewSrcDoc(liveFiles), [liveFiles]);

  const previewMaxWidth =
    viewport === "mobile" ? "375px" : viewport === "tablet" ? "768px" : "100%";

  return (
    <StudioShell
      user={user}
      title="App Builder & Code Studio"
      subtitle="Multi-file HTML/CSS/JS workspace with isolated iframe preview and ZIP export"
      fullBleed
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="nx-btn-secondary"
            onClick={() => setNewProjOpen(true)}
          >
            <FolderPlus className="h-4 w-4" />
            <span className="hidden sm:inline">New Project</span>
          </button>
          {activeProject && (
            <a
              href={`/api/projects/${activeProject.id}/export`}
              className="nx-btn-primary"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Export ZIP</span>
            </a>
          )}
        </div>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Project switcher & AI prompt strip */}
        <div
          className="flex flex-col gap-3 border-b px-4 py-3 lg:flex-row lg:items-center lg:justify-between"
          style={{
            background: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select project"
              value={activeProject?.id || ""}
              onChange={(e) => {
                if (e.target.value) void loadProject(e.target.value);
              }}
              className="nx-input !w-auto min-w-[180px] !py-1.5 text-xs"
            >
              {projects.length === 0 ? (
                <option value="">No projects</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
            </select>
            {activeProject && (
              <button
                type="button"
                onClick={() => void handleDeleteProject()}
                className="nx-btn-ghost !p-1.5"
                title="Delete project"
                aria-label="Delete project"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

          <form onSubmit={handleGenerate} className="flex flex-1 items-center gap-2 lg:max-w-xl">
            <input
              type="text"
              value={genPrompt}
              onChange={(e) => setGenPrompt(e.target.value)}
              placeholder="Ask AI to build or update this app (e.g., build a Pomodoro timer)…"
              className="nx-input !py-1.5 text-xs"
              disabled={!activeProject || generating}
            />
            <button
              type="submit"
              disabled={!activeProject || !genPrompt.trim() || generating}
              className="nx-btn-primary !py-1.5 shrink-0 !text-xs"
            >
              {generating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Generate
            </button>
          </form>
        </div>

        {error && (
          <div
            role="alert"
            className="border-b px-4 py-2 text-xs"
            style={{
              background: "var(--danger-soft)",
              borderColor: "rgba(239,68,68,0.25)",
              color: "#fca5a5",
            }}
          >
            {error}
          </div>
        )}

        {genNotice && (
          <div
            className="flex items-center justify-between gap-2 border-b px-4 py-2 text-xs"
            style={{
              background: genNotice.source === "ollama" ? "var(--ok-soft)" : "var(--warn-soft)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <span>
              <strong>{genNotice.source === "ollama" ? "Ollama" : "Demo Mode"}:</strong>{" "}
              {genNotice.text}
            </span>
            <button
              type="button"
              onClick={() => setGenNotice(null)}
              className="underline opacity-80"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex flex-1 items-center justify-center gap-2 text-sm" style={{ color: "var(--text-muted)" }}>
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading App Builder…
          </div>
        ) : !activeProject ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <FileCode2 className="h-10 w-10" style={{ color: "var(--text-muted)" }} />
            <h2 className="text-lg font-semibold">No projects yet</h2>
            <p className="max-w-sm text-sm" style={{ color: "var(--text-secondary)" }}>
              Create your first multi-file web app project to edit code, preview live in a sandboxed iframe, and export as ZIP.
            </p>
            <button type="button" className="nx-btn-primary" onClick={() => setNewProjOpen(true)}>
              <Plus className="h-4 w-4" />
              Create Project
            </button>
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12 lg:overflow-hidden">
            {/* File Explorer */}
            <aside
              className="flex flex-col border-b lg:col-span-2 lg:border-b-0 lg:border-r"
              style={{
                background: "var(--bg-sidebar)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div
                className="flex items-center justify-between border-b px-3 py-2 text-[11px] font-semibold uppercase tracking-wider"
                style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}
              >
                <span>Files</span>
                <button
                  type="button"
                  onClick={() => setNewFileOpen((v) => !v)}
                  className="rounded p-1 hover:bg-[var(--bg-hover)]"
                  title="New file"
                  aria-label="New file"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              {newFileOpen && (
                <form onSubmit={handleCreateFile} className="border-b p-2 space-y-1.5" style={{ borderColor: "var(--border-subtle)" }}>
                  <input
                    type="text"
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    placeholder="utils.js"
                    className="nx-input !py-1 text-xs font-mono"
                    required
                  />
                  <button type="submit" className="nx-btn-primary w-full !py-1 !text-xs">
                    Add File
                  </button>
                </form>
              )}
              <ul className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
                {activeProject.files.map((file) => {
                  const active = file.path === activeFilePath;
                  return (
                    <li
                      key={file.id}
                      className="flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-xs font-mono"
                      style={{
                        background: active ? "var(--accent-soft)" : "transparent",
                        color: active ? "var(--accent-bright)" : "var(--text-secondary)",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => selectFile(file)}
                        className="min-w-0 flex-1 truncate text-left"
                      >
                        {file.path}
                      </button>
                      {activeProject.files.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteFile(file.path)}
                          className="opacity-50 hover:opacity-100"
                          aria-label={`Delete ${file.path}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </aside>

            {/* Code Editor */}
            <section
              className="flex min-h-[320px] flex-col border-b lg:col-span-5 lg:min-h-0 lg:border-b-0 lg:border-r"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div
                className="flex items-center justify-between border-b px-3 py-2"
                style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
              >
                <span className="truncate font-mono text-xs">
                  {activeFilePath} {dirty ? "•" : ""}
                </span>
                <button
                  type="button"
                  onClick={() => void handleSaveFile()}
                  disabled={saving || !dirty}
                  className="nx-btn-secondary !py-1 !px-2.5 !text-xs"
                >
                  {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                  Save
                </button>
              </div>
              <textarea
                value={editorContent}
                onChange={(e) => {
                  setEditorContent(e.target.value);
                  setDirty(true);
                }}
                spellCheck={false}
                aria-label={`Code editor for ${activeFilePath}`}
                className="flex-1 resize-none border-0 p-4 font-mono text-[12.5px] leading-relaxed outline-none"
                style={{
                  background: "var(--bg-canvas)",
                  color: "var(--text-primary)",
                }}
              />
            </section>

            {/* Sandboxed Live Preview */}
            <section className="flex min-h-[360px] flex-col lg:col-span-5 lg:min-h-0">
              <div
                className="flex items-center justify-between border-b px-3 py-2"
                style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
              >
                <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  Isolated Sandbox Preview
                </span>
                <div className="flex items-center gap-1">
                  {[
                    { id: "desktop" as const, icon: Monitor, label: "Desktop preview" },
                    { id: "tablet" as const, icon: Tablet, label: "Tablet preview" },
                    { id: "mobile" as const, icon: Smartphone, label: "Mobile preview" },
                  ].map(({ id, icon: Icon, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setViewport(id)}
                      aria-label={label}
                      className="rounded p-1.5"
                      style={{
                        background: viewport === id ? "var(--accent-soft)" : "transparent",
                        color: viewport === id ? "var(--accent-bright)" : "var(--text-muted)",
                      }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPreviewNonce((n) => n + 1)}
                    aria-label="Reload preview"
                    className="rounded p-1.5"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div
                className="flex flex-1 justify-center overflow-auto p-3"
                style={{ background: "#05070c" }}
              >
                <iframe
                  key={`${activeProject.id}-${previewNonce}`}
                  title="Nexora app live preview"
                  sandbox="allow-scripts"
                  srcDoc={srcDoc}
                  className="h-full min-h-[300px] w-full rounded-lg border bg-white"
                  style={{
                    maxWidth: previewMaxWidth,
                    borderColor: "var(--border-strong)",
                  }}
                />
              </div>
            </section>
          </div>
        )}
      </div>

      {/* New Project Modal */}
      {newProjOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="nx-panel w-full max-w-md p-5 space-y-4">
            <h2 className="text-base font-semibold">Create App Builder Project</h2>
            <form onSubmit={handleCreateProject} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="proj-name" className="block text-xs font-medium">
                  Project Name
                </label>
                <input
                  id="proj-name"
                  type="text"
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  placeholder="Nexora Habit Tracker"
                  className="nx-input"
                  required
                  minLength={2}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="proj-template" className="block text-xs font-medium">
                  Starter Template
                </label>
                <select
                  id="proj-template"
                  value={newProjTemplate}
                  onChange={(e) =>
                    setNewProjTemplate(e.target.value as "landing" | "dashboard" | "blank")
                  }
                  className="nx-input"
                >
                  <option value="landing">Interactive Landing Page</option>
                  <option value="dashboard">Telemetry Dashboard</option>
                  <option value="blank">Blank HTML/CSS/JS</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="nx-btn-secondary"
                  onClick={() => setNewProjOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="nx-btn-primary">
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </StudioShell>
  );
}
