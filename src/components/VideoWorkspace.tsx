"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Download,
  Film,
  ImagePlus,
  Loader2,
  Play,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { StudioShell, type ShellUser } from "./StudioShell";

interface VideoSceneItem {
  id?: string;
  orderIndex: number;
  title: string;
  narration: string;
  caption: string;
  durationSec: number;
  bgColor: string;
  accentColor: string;
  imagePath?: string | null;
}

interface VideoProjectItem {
  id: string;
  title: string;
  prompt: string;
  aspectRatio: "16:9" | "9:16" | "1:1";
  voiceEnabled: boolean;
  status: "DRAFT" | "RENDERING" | "READY" | "FAILED";
  outputPath: string | null;
  sizeBytes: number | null;
  durationSec: number | null;
  errorMessage: string | null;
  updatedAt: string;
  scenes: VideoSceneItem[];
}

function formatBytes(bytes: number | null): string {
  if (!bytes) return "—";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function VideoWorkspace({
  user,
  ffmpegAvailable,
  espeakAvailable,
}: {
  user: ShellUser;
  ffmpegAvailable: boolean;
  espeakAvailable: boolean;
}) {
  const [videos, setVideos] = useState<VideoProjectItem[]>([]);
  const [active, setActive] = useState<VideoProjectItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [generatingBoard, setGeneratingBoard] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [renderNonce, setRenderNonce] = useState(0);
  const [newOpen, setNewOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newPrompt, setNewPrompt] = useState("");
  const [newAspect, setNewAspect] = useState<"16:9" | "9:16" | "1:1">("16:9");

  const loadVideos = useCallback(async () => {
    try {
      const res = await fetch("/api/videos", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { videos: VideoProjectItem[] };
      setVideos(data.videos || []);
      setActive((prev) => {
        if (prev) {
          return data.videos.find((v) => v.id === prev.id) || data.videos[0] || null;
        }
        return data.videos[0] || null;
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVideos();
  }, [loadVideos]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setError(null);
    const res = await fetch("/api/videos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle.trim(),
        prompt: newPrompt.trim(),
        aspectRatio: newAspect,
        voiceEnabled: espeakAvailable,
        autoStoryboard: true,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { video?: VideoProjectItem; error?: string };
    if (!res.ok || !data.video) {
      setError(data.error || "Could not create video project.");
      return;
    }
    setVideos((prev) => [data.video!, ...prev]);
    setActive(data.video);
    setNewTitle("");
    setNewPrompt("");
    setNewOpen(false);
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/videos/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    const next = videos.filter((v) => v.id !== id);
    setVideos(next);
    if (active?.id === id) setActive(next[0] || null);
  };

  const updateActiveScene = (idx: number, patch: Partial<VideoSceneItem>) => {
    setActive((prev) => {
      if (!prev) return prev;
      const scenes = prev.scenes.map((sc, i) => (i === idx ? { ...sc, ...patch } : sc));
      return { ...prev, scenes };
    });
  };

  const addScene = () => {
    setActive((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        scenes: [
          ...prev.scenes,
          {
            orderIndex: prev.scenes.length,
            title: `Scene ${prev.scenes.length + 1}`,
            narration: "Describe this step clearly.",
            caption: "Key takeaway caption",
            durationSec: 4,
            bgColor: "#0a101d",
            accentColor: "#06b6d4",
          },
        ],
      };
    });
  };

  const removeScene = (idx: number) => {
    setActive((prev) => {
      if (!prev || prev.scenes.length <= 1) return prev;
      return {
        ...prev,
        scenes: prev.scenes
          .filter((_, i) => i !== idx)
          .map((s, i) => ({ ...s, orderIndex: i })),
      };
    });
  };

  const saveChanges = async (): Promise<VideoProjectItem | null> => {
    if (!active) return null;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/videos/${active.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: active.title,
          prompt: active.prompt,
          aspectRatio: active.aspectRatio,
          voiceEnabled: active.voiceEnabled,
          scenes: active.scenes.map((s, idx) => ({
            ...s,
            orderIndex: idx,
          })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { video?: VideoProjectItem; error?: string };
      if (!res.ok || !data.video) {
        setError(data.error || "Could not save storyboard.");
        return null;
      }
      setActive(data.video);
      setVideos((prev) => prev.map((v) => (v.id === data.video!.id ? data.video! : v)));
      setNotice("Storyboard saved.");
      return data.video;
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerateStoryboard = async () => {
    if (!active || generatingBoard) return;
    setGeneratingBoard(true);
    setError(null);
    setNotice(null);
    try {
      await saveChanges();
      const res = await fetch(`/api/videos/${active.id}/storyboard`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        video?: VideoProjectItem;
        providerSource?: string;
        error?: string;
      };
      if (!res.ok || !data.video) {
        setError(data.error || "Storyboard generation failed.");
        return;
      }
      setActive(data.video);
      setVideos((prev) => prev.map((v) => (v.id === data.video!.id ? data.video! : v)));
      setNotice(
        data.providerSource === "ollama"
          ? "Generated new storyboard via Ollama."
          : "Generated new storyboard using offline demo template."
      );
    } finally {
      setGeneratingBoard(false);
    }
  };

  const handleUploadSceneImage = async (sceneId: string | undefined, file: File | undefined) => {
    if (!active || !sceneId || !file) {
      setError("Save the storyboard first before uploading an image to a newly added scene.");
      return;
    }
    setError(null);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`/api/videos/${active.id}/scenes/${sceneId}/image`, {
      method: "POST",
      body: fd,
    });
    const data = (await res.json().catch(() => ({}))) as { scene?: VideoSceneItem; error?: string };
    if (!res.ok || !data.scene) {
      setError(data.error || "Image upload failed.");
      return;
    }
    setActive((prev) =>
      prev
        ? {
            ...prev,
            scenes: prev.scenes.map((s) => (s.id === sceneId ? { ...s, imagePath: data.scene!.imagePath } : s)),
          }
        : prev
    );
    setNotice("Scene background image uploaded.");
  };

  const handleRender = async () => {
    if (!active || rendering) return;
    setError(null);
    setNotice(null);
    const saved = await saveChanges();
    if (!saved) return;

    setRendering(true);
    try {
      const res = await fetch(`/api/videos/${active.id}/render`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        video?: VideoProjectItem;
        usedTts?: boolean;
        error?: string;
      };
      if (!res.ok || !data.video) {
        setError(data.error || "FFmpeg rendering failed.");
        return;
      }
      setActive(data.video);
      setVideos((prev) => prev.map((v) => (v.id === data.video!.id ? data.video! : v)));
      setRenderNonce((n) => n + 1);
      setNotice(
        `Rendered MP4 successfully (${data.video.durationSec ?? "?"}s, ${formatBytes(data.video.sizeBytes)})${
          data.usedTts ? " with espeak-ng voiceover" : ""
        }.`
      );
    } finally {
      setRendering(false);
    }
  };

  return (
    <StudioShell
      user={user}
      title="Video Studio"
      subtitle="Storyboard editor with real local FFmpeg H.264/AAC MP4 rendering & espeak-ng narration"
      actions={
        <button type="button" className="nx-btn-primary" onClick={() => setNewOpen(true)} aria-label="New Video">
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">New Video</span>
        </button>
      }
    >
      <div className="space-y-4">
        {!ffmpegAvailable && (
          <div
            className="rounded-lg border p-3.5 text-sm"
            style={{
              background: "var(--danger-soft)",
              borderColor: "rgba(239,68,68,0.3)",
              color: "#fca5a5",
            }}
          >
            FFmpeg binary not detected on this server. Install <code>ffmpeg</code> or use Docker Compose to render MP4 files.
          </div>
        )}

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

        {loading ? (
          <div className="flex items-center gap-2 py-12 text-sm" style={{ color: "var(--text-muted)" }}>
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading video projects…
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Project List */}
            <aside className="nx-panel lg:col-span-3 p-3 space-y-2 h-fit">
              <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                Video Projects ({videos.length})
              </div>
              {videos.length === 0 ? (
                <p className="px-2 py-3 text-xs" style={{ color: "var(--text-muted)" }}>
                  Create a video project to start building scenes.
                </p>
              ) : (
                videos.map((v) => {
                  const isActive = v.id === active?.id;
                  return (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2"
                      style={{
                        background: isActive ? "var(--accent-soft)" : "transparent",
                        color: isActive ? "var(--accent-bright)" : "var(--text-secondary)",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setActive(v)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="truncate text-[13px] font-medium">{v.title}</div>
                        <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                          {v.status} · {v.aspectRatio}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(v.id)}
                        className="opacity-60 hover:opacity-100"
                        aria-label={`Delete ${v.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </aside>

            {/* Editor & Player */}
            <section className="space-y-4 lg:col-span-9">
              {!active ? (
                <div className="nx-panel flex flex-col items-center justify-center gap-3 p-12 text-center">
                  <Film className="h-10 w-10" style={{ color: "var(--text-muted)" }} />
                  <h2 className="text-lg font-semibold">No video selected</h2>
                  <p className="max-w-sm text-sm" style={{ color: "var(--text-secondary)" }}>
                    Create a video project, customize scenes and voiceover narration, and export a real H.264 MP4 rendered with FFmpeg.
                  </p>
                  <button type="button" className="nx-btn-primary" onClick={() => setNewOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Create Video Project
                  </button>
                </div>
              ) : (
                <>
                  {/* Video Settings Bar */}
                  <div className="nx-panel p-4 space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-6">
                        <label htmlFor="vid-title" className="mb-1 block text-xs font-medium">
                          Video Title
                        </label>
                        <input
                          id="vid-title"
                          value={active.title}
                          onChange={(e) => setActive({ ...active, title: e.target.value })}
                          className="nx-input"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label htmlFor="vid-aspect" className="mb-1 block text-xs font-medium">
                          Aspect Ratio
                        </label>
                        <select
                          id="vid-aspect"
                          value={active.aspectRatio}
                          onChange={(e) =>
                            setActive({
                              ...active,
                              aspectRatio: e.target.value as "16:9" | "9:16" | "1:1",
                            })
                          }
                          className="nx-input"
                        >
                          <option value="16:9">16:9 Landscape</option>
                          <option value="9:16">9:16 Vertical</option>
                          <option value="1:1">1:1 Square</option>
                        </select>
                      </div>
                      <div className="flex items-end sm:col-span-3">
                        <label className="flex cursor-pointer items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={active.voiceEnabled}
                            onChange={(e) =>
                              setActive({ ...active, voiceEnabled: e.target.checked })
                            }
                            disabled={!espeakAvailable}
                          />
                          <span>Voiceover ({espeakAvailable ? "espeak-ng" : "missing"})</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="vid-prompt" className="mb-1 block text-xs font-medium">
                        Topic / Script Brief
                      </label>
                      <input
                        id="vid-prompt"
                        value={active.prompt}
                        onChange={(e) => setActive({ ...active, prompt: e.target.value })}
                        placeholder="Explain how Nexora runs private AI locally..."
                        className="nx-input"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleRegenerateStoryboard()}
                        disabled={generatingBoard}
                        className="nx-btn-secondary"
                      >
                        {generatingBoard ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        Generate Storyboard
                      </button>
                      <button
                        type="button"
                        onClick={() => void saveChanges()}
                        disabled={saving}
                        className="nx-btn-secondary"
                      >
                        {saving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        Save Scenes
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRender()}
                        disabled={rendering || !ffmpegAvailable}
                        className="nx-btn-primary"
                      >
                        {rendering ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Play className="h-4 w-4" />
                        )}
                        {rendering ? "Rendering MP4…" : "Render MP4"}
                      </button>
                    </div>
                  </div>

                  {/* Rendered Player */}
                  {active.status === "READY" && active.outputPath && (
                    <div className="nx-panel p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-semibold">
                          Rendered Output · {active.durationSec ?? "?"}s ·{" "}
                          {formatBytes(active.sizeBytes)}
                        </div>
                        <a
                          href={`/api/videos/${active.id}/download?download=1`}
                          className="nx-btn-secondary !py-1.5 !text-xs"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download MP4
                        </a>
                      </div>
                      <video
                        key={`${active.id}-${renderNonce}`}
                        controls
                        className="max-h-[420px] w-full rounded-lg border bg-black"
                        style={{ borderColor: "var(--border-subtle)" }}
                        src={`/api/videos/${active.id}/download?v=${renderNonce}`}
                      />
                    </div>
                  )}

                  {active.status === "FAILED" && active.errorMessage && (
                    <div
                      className="rounded-lg border p-3 text-xs"
                      style={{
                        background: "var(--danger-soft)",
                        borderColor: "rgba(239,68,68,0.3)",
                        color: "#fca5a5",
                      }}
                    >
                      Last render error: {active.errorMessage}
                    </div>
                  )}

                  {/* Scene Cards */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold">
                        Timeline Scenes ({active.scenes.length})
                      </h2>
                      <button
                        type="button"
                        onClick={addScene}
                        className="nx-btn-secondary !py-1 !text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Scene
                      </button>
                    </div>

                    {active.scenes.map((scene, idx) => (
                      <div key={scene.id || `new-${idx}`} className="nx-panel p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs" style={{ color: "var(--accent-bright)" }}>
                            SCENE {idx + 1}
                          </span>
                          <div className="flex items-center gap-2">
                            <label className="nx-btn-ghost cursor-pointer !py-1 !px-2 !text-xs">
                              <ImagePlus className="h-3.5 w-3.5" />
                              {scene.imagePath ? "Replace Image" : "Add Image"}
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                className="hidden"
                                onChange={(e) =>
                                  void handleUploadSceneImage(scene.id, e.target.files?.[0])
                                }
                              />
                            </label>
                            {active.scenes.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeScene(idx)}
                                className="nx-btn-ghost !p-1"
                                aria-label={`Remove scene ${idx + 1}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                          <div className="sm:col-span-6">
                            <label className="mb-1 block text-[11px]" style={{ color: "var(--text-muted)" }}>
                              Title
                            </label>
                            <input
                              value={scene.title}
                              onChange={(e) => updateActiveScene(idx, { title: e.target.value })}
                              className="nx-input !py-1.5 text-xs"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-[11px]" style={{ color: "var(--text-muted)" }}>
                              Duration (s)
                            </label>
                            <input
                              type="number"
                              min={2}
                              max={20}
                              step={0.5}
                              value={scene.durationSec}
                              onChange={(e) =>
                                updateActiveScene(idx, {
                                  durationSec: Number.parseFloat(e.target.value) || 4,
                                })
                              }
                              className="nx-input !py-1.5 text-xs"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-[11px]" style={{ color: "var(--text-muted)" }}>
                              Background
                            </label>
                            <input
                              type="color"
                              value={scene.bgColor}
                              onChange={(e) => updateActiveScene(idx, { bgColor: e.target.value })}
                              className="h-[34px] w-full cursor-pointer rounded-md border bg-transparent p-0.5"
                              style={{ borderColor: "var(--border-subtle)" }}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-[11px]" style={{ color: "var(--text-muted)" }}>
                              Accent
                            </label>
                            <input
                              type="color"
                              value={scene.accentColor}
                              onChange={(e) =>
                                updateActiveScene(idx, { accentColor: e.target.value })
                              }
                              className="h-[34px] w-full cursor-pointer rounded-md border bg-transparent p-0.5"
                              style={{ borderColor: "var(--border-subtle)" }}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px]" style={{ color: "var(--text-muted)" }}>
                              Voiceover Narration (espeak-ng)
                            </label>
                            <textarea
                              rows={2}
                              value={scene.narration}
                              onChange={(e) =>
                                updateActiveScene(idx, { narration: e.target.value })
                              }
                              className="nx-input text-xs"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px]" style={{ color: "var(--text-muted)" }}>
                              On-screen Caption
                            </label>
                            <textarea
                              rows={2}
                              value={scene.caption}
                              onChange={(e) => updateActiveScene(idx, { caption: e.target.value })}
                              className="nx-input text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </div>

      {newOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="nx-panel w-full max-w-md p-5 space-y-4">
            <h2 className="text-base font-semibold">New Video Project</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="new-vid-title" className="block text-xs font-medium">
                  Title
                </label>
                <input
                  id="new-vid-title"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Nexora Launch Overview"
                  className="nx-input"
                  required
                  minLength={2}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="new-vid-prompt" className="block text-xs font-medium">
                  Prompt / Topic
                </label>
                <textarea
                  id="new-vid-prompt"
                  rows={2}
                  value={newPrompt}
                  onChange={(e) => setNewPrompt(e.target.value)}
                  placeholder="Show how self-hosted AI keeps code and documents private."
                  className="nx-input"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="new-vid-aspect" className="block text-xs font-medium">
                  Aspect Ratio
                </label>
                <select
                  id="new-vid-aspect"
                  value={newAspect}
                  onChange={(e) => setNewAspect(e.target.value as "16:9" | "9:16" | "1:1")}
                  className="nx-input"
                >
                  <option value="16:9">16:9 Landscape</option>
                  <option value="9:16">9:16 Vertical</option>
                  <option value="1:1">1:1 Square</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" className="nx-btn-secondary" onClick={() => setNewOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="nx-btn-primary">
                  Create Video
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </StudioShell>
  );
}
