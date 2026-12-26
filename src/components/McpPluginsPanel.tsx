"use client";

import { useState } from "react";
import { Plug, Plus, Trash2 } from "lucide-react";

interface McpPlugin {
  id: string;
  name: string;
  url: string;
  description: string;
  enabled: boolean;
}

const STORAGE_KEY = "nexora_mcp_plugins_v1";

const DEFAULT_PLUGINS: McpPlugin[] = [
  {
    id: "mcp-web-search",
    name: "Web Search (Built-in)",
    url: "nexora://builtin/web-search",
    description: "Real-time grounded web search via Nexora Cloud.",
    enabled: true,
  },
  {
    id: "mcp-rag-docs",
    name: "Knowledge Base RAG (Built-in)",
    url: "nexora://builtin/rag",
    description: "Search and cite documents uploaded to your workspace.",
    enabled: true,
  },
];

function loadInitialPlugins(): McpPlugin[] {
  if (typeof window === "undefined") return DEFAULT_PLUGINS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PLUGINS;
    const parsed = JSON.parse(raw) as McpPlugin[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_PLUGINS;
  } catch {
    return DEFAULT_PLUGINS;
  }
}

export function McpPluginsPanel() {
  const [plugins, setPlugins] = useState<McpPlugin[]>(loadInitialPlugins);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  const persist = (next: McpPlugin[]) => {
    setPlugins(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues.
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanName = name.trim();
    const cleanUrl = url.trim();
    if (!cleanName || !cleanUrl) {
      setError("Please enter both a plugin name and an MCP server URL.");
      return;
    }
    if (
      !cleanUrl.startsWith("https://") &&
      !cleanUrl.startsWith("http://") &&
      !cleanUrl.startsWith("nexora://")
    ) {
      setError("URL must start with https://, http://, or nexora://");
      return;
    }
    const next: McpPlugin[] = [
      ...plugins,
      {
        id: `mcp-${Date.now()}`,
        name: cleanName.slice(0, 80),
        url: cleanUrl.slice(0, 200),
        description: description.trim().slice(0, 160),
        enabled: true,
      },
    ];
    persist(next);
    setName("");
    setUrl("");
    setDescription("");
  };

  const togglePlugin = (id: string) => {
    persist(plugins.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p)));
  };

  const removePlugin = (id: string) => {
    persist(plugins.filter((p) => p.id !== id));
  };

  return (
    <section className="nx-panel overflow-hidden">
      <div
        className="flex items-center justify-between border-b px-5 py-3.5"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center gap-2">
          <Plug className="h-4 w-4" style={{ color: "var(--accent-bright)" }} />
          <h2 className="text-sm font-semibold">MCP Plugins</h2>
        </div>
        <span
          className="nx-badge"
          style={{ background: "var(--bg-elevated)", color: "var(--text-muted)" }}
        >
          {plugins.filter((p) => p.enabled).length} enabled
        </span>
      </div>

      <div className="space-y-4 p-5">
        <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          Connect Model Context Protocol (MCP) servers and tools to organize extensions for your
          workspace. Custom server entries are saved locally in your browser.
        </p>

        <div className="space-y-2">
          {plugins.map((plugin) => {
            const isBuiltin = plugin.url.startsWith("nexora://builtin/");
            return (
              <div
                key={plugin.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5"
                style={{
                  borderColor: "var(--border-subtle)",
                  background: "var(--bg-canvas)",
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{plugin.name}</span>
                    {isBuiltin && (
                      <span
                        className="nx-badge !py-0 !text-[10px]"
                        style={{ background: "var(--accent-soft)", color: "var(--accent-bright)" }}
                      >
                        Built-in
                      </span>
                    )}
                  </div>
                  <div className="truncate font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {plugin.url}
                  </div>
                  {plugin.description && (
                    <div className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                      {plugin.description}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => togglePlugin(plugin.id)}
                    className={plugin.enabled ? "nx-btn-primary !py-1 !text-xs" : "nx-btn-secondary !py-1 !text-xs"}
                  >
                    {plugin.enabled ? "Enabled" : "Disabled"}
                  </button>
                  {!isBuiltin && (
                    <button
                      type="button"
                      onClick={() => removePlugin(plugin.id)}
                      className="rounded p-1.5 transition hover:opacity-80"
                      style={{ color: "var(--text-muted)" }}
                      aria-label={`Remove ${plugin.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAdd} className="space-y-3 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
          <div className="text-xs font-semibold">Add MCP Plugin</div>
          {error && (
            <p className="text-xs" style={{ color: "var(--danger)" }}>
              {error}
            </p>
          )}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Plugin name (e.g. GitHub MCP)"
              className="nx-input !text-xs"
              aria-label="MCP plugin name"
            />
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://your-mcp-server/sse"
              className="nx-input !text-xs font-mono"
              aria-label="MCP plugin URL"
            />
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description"
              className="nx-input flex-1 !text-xs"
              aria-label="MCP plugin description"
            />
            <button type="submit" className="nx-btn-primary shrink-0 !text-xs">
              <Plus className="h-3.5 w-3.5" />
              Add Plugin
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
