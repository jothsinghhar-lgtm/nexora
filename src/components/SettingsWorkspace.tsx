"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, Save, ShieldCheck } from "lucide-react";
import { McpPluginsPanel } from "./McpPluginsPanel";
import { StudioShell, type ShellUser } from "./StudioShell";
import { useTheme } from "./ThemeProvider";

interface HealthPayload {
  status: string;
  database: boolean;
  services: {
    ollama: { online: boolean; models: Array<{ name: string }>; latencyMs: number; error?: string; baseUrl?: string };
    searxng: { online: boolean; latencyMs: number; error?: string; baseUrl?: string };
    ffmpeg: { available: boolean; version?: string; error?: string };
    espeak: { available: boolean; version?: string; error?: string };
  };
}

interface SettingsPayload {
  ollamaBaseUrl?: string;
  searxngBaseUrl?: string;
  defaultChatModel: string;
  defaultCodeModel: string;
  defaultEmbedModel: string;
  allowRegistration: boolean;
  demoFallbackEnabled: boolean;
}

interface AdminUserItem {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "USER";
  active: boolean;
  createdAt: string;
  _count: {
    conversations: number;
    projects: number;
    documents: number;
    videoProjects: number;
  };
}

interface AuditLogItem {
  id: string;
  action: string;
  details: string;
  createdAt: string;
  user: { email: string } | null;
}

export function SettingsWorkspace({ user }: { user: ShellUser }) {
  const { theme, setTheme } = useTheme();
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [settings, setSettings] = useState<SettingsPayload | null>(null);
  const [adminUsers, setAdminUsers] = useState<AdminUserItem[]>([]);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isAdmin = user.role === "ADMIN";

  const refreshDiagnostics = useCallback(async () => {
    setChecking(true);
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (res.ok) {
        setHealth((await res.json()) as HealthPayload);
      }
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [hRes, sRes] = await Promise.all([
          fetch("/api/health", { cache: "no-store" }),
          fetch("/api/settings", { cache: "no-store" }),
        ]);
        if (active && hRes.ok) {
          setHealth((await hRes.json()) as HealthPayload);
        }
        if (active && sRes.ok) {
          const data = (await sRes.json()) as { settings: SettingsPayload };
          setSettings(data.settings);
        }
        if (active && isAdmin) {
          const aRes = await fetch("/api/admin/users", { cache: "no-store" });
          if (active && aRes.ok) {
            const data = (await aRes.json()) as { users: AdminUserItem[]; logs: AuditLogItem[] };
            setAdminUsers(data.users || []);
            setLogs(data.logs || []);
          }
        }
      } catch {
        // Ignore transient offline mount errors; diagnostics button can retry.
      }
    })();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings || !isAdmin) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = (await res.json().catch(() => ({}))) as { settings?: SettingsPayload; error?: string };
      if (!res.ok || !data.settings) {
        setError(data.error || "Failed to update settings.");
        return;
      }
      setSettings(data.settings);
      setNotice("Configuration saved. Re-testing local services…");
      await refreshDiagnostics();
    } finally {
      setSaving(false);
    }
  };

  const toggleUserRole = async (target: AdminUserItem) => {
    setError(null);
    const nextRole = target.role === "ADMIN" ? "USER" : "ADMIN";
    const res = await fetch(`/api/admin/users/${target.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(data.error || "Could not update user role.");
      return;
    }
    setAdminUsers((prev) =>
      prev.map((u) => (u.id === target.id ? { ...u, role: nextRole } : u))
    );
  };

  const toggleUserActive = async (target: AdminUserItem) => {
    setError(null);
    const res = await fetch(`/api/admin/users/${target.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !target.active }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(data.error || "Could not update user status.");
      return;
    }
    setAdminUsers((prev) =>
      prev.map((u) => (u.id === target.id ? { ...u, active: !target.active } : u))
    );
  };

  return (
    <StudioShell
      user={user}
      title="Settings & Diagnostics"
      subtitle="Runtime connectivity, appearance preferences, and admin controls"
      actions={
        <button
          type="button"
          onClick={() => void refreshDiagnostics()}
          disabled={checking}
          className="nx-btn-secondary"
          aria-label="Test Services"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} />
          <span className="hidden sm:inline">Test Services</span>
        </button>
      }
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

        {/* Service Diagnostics */}
        <section className="nx-panel p-5 space-y-4">
          <h2 className="text-sm font-semibold">Live Runtime Diagnostics</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {[
              {
                name: "SQLite Database",
                ok: Boolean(health?.database),
                detail: health?.database ? "Connected" : "Checking…",
              },
              {
                name: "Ollama LLM Service",
                ok: Boolean(health?.services.ollama.online),
                detail: health?.services.ollama.online
                  ? `${health.services.ollama.models.length} model(s) · ${health.services.ollama.latencyMs}ms`
                  : health?.services.ollama.error || "Offline",
              },
              {
                name: "SearXNG Search API",
                ok: Boolean(health?.services.searxng.online),
                detail: health?.services.searxng.online
                  ? `Connected · ${health.services.searxng.latencyMs}ms`
                  : health?.services.searxng.error || "Offline",
              },
              {
                name: "FFmpeg + espeak-ng",
                ok: Boolean(health?.services.ffmpeg.available),
                detail: `ffmpeg: ${health?.services.ffmpeg.available ? "ready" : "missing"} · espeak-ng: ${health?.services.espeak.available ? "ready" : "missing"}`,
              },
            ].map((row) => (
              <div
                key={row.name}
                className="flex items-center justify-between gap-3 rounded-lg border p-3.5"
                style={{ borderColor: "var(--border-subtle)", background: "var(--bg-canvas)" }}
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium">{row.name}</div>
                  <div className="truncate font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {row.detail}
                  </div>
                </div>
                <span
                  className="nx-badge shrink-0"
                  style={{
                    background: row.ok ? "var(--ok-soft)" : "var(--warn-soft)",
                    color: row.ok ? "var(--ok)" : "var(--warn)",
                  }}
                >
                  {row.ok ? "Online" : "Offline"}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Appearance */}
        <section className="nx-panel flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="text-sm font-semibold">Workspace Appearance</h2>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Choose between the default obsidian dark studio or high-contrast light mode.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(["dark", "light"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTheme(t)}
                className={theme === t ? "nx-btn-primary" : "nx-btn-secondary"}
              >
                {t === "dark" ? "Dark Mode" : "Light Mode"}
              </button>
            ))}
          </div>
        </section>

        {/* Admin Runtime Config */}
        {isAdmin && settings && (
          <form onSubmit={handleSaveSettings} className="nx-panel p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" style={{ color: "var(--accent-bright)" }} />
              <h2 className="text-sm font-semibold">Administrator Service Configuration</h2>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="cfg-ollama" className="block text-xs font-medium">
                  Ollama Base URL
                </label>
                <input
                  id="cfg-ollama"
                  value={settings.ollamaBaseUrl || ""}
                  onChange={(e) => setSettings({ ...settings, ollamaBaseUrl: e.target.value })}
                  className="nx-input font-mono text-xs"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="cfg-searxng" className="block text-xs font-medium">
                  SearXNG Base URL
                </label>
                <input
                  id="cfg-searxng"
                  value={settings.searxngBaseUrl || ""}
                  onChange={(e) => setSettings({ ...settings, searxngBaseUrl: e.target.value })}
                  className="nx-input font-mono text-xs"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="cfg-chat-model" className="block text-xs font-medium">
                  Default Chat Model
                </label>
                <input
                  id="cfg-chat-model"
                  value={settings.defaultChatModel}
                  onChange={(e) => setSettings({ ...settings, defaultChatModel: e.target.value })}
                  className="nx-input font-mono text-xs"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="cfg-code-model" className="block text-xs font-medium">
                  Default Code Model
                </label>
                <input
                  id="cfg-code-model"
                  value={settings.defaultCodeModel}
                  onChange={(e) => setSettings({ ...settings, defaultCodeModel: e.target.value })}
                  className="nx-input font-mono text-xs"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="cfg-embed-model" className="block text-xs font-medium">
                  Default Embedding Model
                </label>
                <input
                  id="cfg-embed-model"
                  value={settings.defaultEmbedModel}
                  onChange={(e) => setSettings({ ...settings, defaultEmbedModel: e.target.value })}
                  className="nx-input font-mono text-xs"
                  required
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-1 text-sm">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={settings.allowRegistration}
                  onChange={(e) =>
                    setSettings({ ...settings, allowRegistration: e.target.checked })
                  }
                />
                <span>Allow public account registration</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={settings.demoFallbackEnabled}
                  onChange={(e) =>
                    setSettings({ ...settings, demoFallbackEnabled: e.target.checked })
                  }
                />
                <span>Enable labeled Demo Fallback when Ollama/SearXNG are offline</span>
              </label>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="nx-btn-primary">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Configuration
              </button>
            </div>
          </form>
        )}

        {/* Admin User Management */}
        {isAdmin && (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <section className="nx-panel overflow-hidden xl:col-span-7">
              <div className="border-b px-5 py-3.5" style={{ borderColor: "var(--border-subtle)" }}>
                <h2 className="text-sm font-semibold">Workspace Users ({adminUsers.length})</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead style={{ background: "var(--bg-elevated)", color: "var(--text-muted)" }}>
                    <tr>
                      <th className="px-4 py-2.5 font-medium">User</th>
                      <th className="px-3 py-2.5 font-medium">Role</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 text-right font-medium">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                    {adminUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3">
                          <div className="font-medium">{u.name}</div>
                          <div className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                            {u.email}
                          </div>
                        </td>
                        <td className="px-3 py-3">{u.role}</td>
                        <td className="px-3 py-3">
                          <span
                            className="nx-badge"
                            style={{
                              background: u.active ? "var(--ok-soft)" : "var(--danger-soft)",
                              color: u.active ? "var(--ok)" : "var(--danger)",
                            }}
                          >
                            {u.active ? "Active" : "Disabled"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              disabled={u.id === user.id}
                              onClick={() => void toggleUserRole(u)}
                              className="nx-btn-secondary !py-1 !px-2 !text-[11px]"
                            >
                              {u.role === "ADMIN" ? "Demote" : "Make Admin"}
                            </button>
                            <button
                              type="button"
                              disabled={u.id === user.id}
                              onClick={() => void toggleUserActive(u)}
                              className="nx-btn-secondary !py-1 !px-2 !text-[11px]"
                            >
                              {u.active ? "Disable" : "Enable"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="nx-panel overflow-hidden xl:col-span-5">
              <div className="border-b px-5 py-3.5" style={{ borderColor: "var(--border-subtle)" }}>
                <h2 className="text-sm font-semibold">Recent Audit Log</h2>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {logs.length === 0 ? (
                  <p className="p-4 text-xs" style={{ color: "var(--text-muted)" }}>
                    No audit entries yet.
                  </p>
                ) : (
                  logs.map((log) => (
                    <div key={log.id} className="px-4 py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-medium">{log.action}</span>
                        <span style={{ color: "var(--text-muted)" }}>
                          {log.user?.email || "system"}
                        </span>
                      </div>
                      {log.details && (
                        <div className="mt-0.5 truncate" style={{ color: "var(--text-secondary)" }}>
                          {log.details}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}
        <McpPluginsPanel />
      </div>
    </StudioShell>
  );
}
