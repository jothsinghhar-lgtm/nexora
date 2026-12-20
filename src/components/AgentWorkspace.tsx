"use client";

import { useCallback, useEffect, useState } from "react";
import { Bot, CheckCircle2, Loader2, Play, Trash2, XCircle } from "lucide-react";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { StudioShell, type ShellUser } from "./StudioShell";

interface AgentStep {
  step: number;
  tool: string;
  input: Record<string, unknown>;
  output: unknown;
  source: "live" | "local" | "demo";
  ok: boolean;
  timestamp: string;
}

interface AgentRunItem {
  id: string;
  projectId: string | null;
  goal: string;
  status: "RUNNING" | "COMPLETED" | "FAILED";
  stepsJson: string;
  finalAnswer: string;
  providerSource: "ollama" | "demo";
  errorMessage: string | null;
  createdAt: string;
}

function parseSteps(raw: string): AgentStep[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function AgentWorkspace({
  user,
  projects,
  defaultModel,
}: {
  user: ShellUser;
  projects: Array<{ id: string; name: string }>;
  defaultModel: string;
}) {
  const [runs, setRuns] = useState<AgentRunItem[]>([]);
  const [active, setActive] = useState<AgentRunItem | null>(null);
  const [goal, setGoal] = useState("");
  const [projectId, setProjectId] = useState<string>("");
  const [maxSteps, setMaxSteps] = useState(4);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRuns = useCallback(async () => {
    try {
      const res = await fetch("/api/agent/runs", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { runs: AgentRunItem[] };
      setRuns(data.runs || []);
      setActive((prev) => prev || data.runs[0] || null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRuns();
  }, [loadRuns]);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal.trim() || running) return;
    setRunning(true);
    setError(null);
    try {
      const res = await fetch("/api/agent/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: goal.trim(),
          projectId: projectId || null,
          model: defaultModel,
          maxSteps,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { run?: AgentRunItem; error?: string };
      if (!res.ok || !data.run) {
        setError(data.error || "Agent execution failed.");
        return;
      }
      setRuns((prev) => [data.run!, ...prev]);
      setActive(data.run);
      setGoal("");
    } finally {
      setRunning(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/agent/runs/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    const next = runs.filter((r) => r.id !== id);
    setRuns(next);
    if (active?.id === id) setActive(next[0] || null);
  };

  const activeSteps = active ? parseSteps(active.stepsJson) : [];

  return (
    <StudioShell
      user={user}
      title="Autonomous Agent Mode"
      subtitle="Bounded tool-calling runs across web search, RAG docs, project files, and video storyboards (no host shell exec)"
    >
      <div className="space-y-5">
        {/* Goal Launcher */}
        <form onSubmit={handleRun} className="nx-panel p-5 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="agent-goal" className="block text-sm font-semibold">
              Agent Goal
            </label>
            <textarea
              id="agent-goal"
              rows={2}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g., Search my knowledge base for Nexora security architecture, write agent-plan.md into my linked project, and create a video storyboard..."
              className="nx-input"
              required
              minLength={5}
            />
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label htmlFor="agent-project" className="mb-1 block text-xs" style={{ color: "var(--text-muted)" }}>
                  Link App Builder Project (optional)
                </label>
                <select
                  id="agent-project"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="nx-input !w-auto min-w-[200px] !py-1.5 text-xs"
                >
                  <option value="">None (read-only workspace)</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="agent-steps" className="mb-1 block text-xs" style={{ color: "var(--text-muted)" }}>
                  Max Steps
                </label>
                <select
                  id="agent-steps"
                  value={maxSteps}
                  onChange={(e) => setMaxSteps(Number(e.target.value))}
                  className="nx-input !w-auto !py-1.5 text-xs"
                >
                  {[2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n} steps
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={running || goal.trim().length < 5}
              className="nx-btn-primary"
            >
              {running ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {running ? "Executing Agent…" : "Run Agent"}
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border px-3 py-2 text-xs"
              style={{
                background: "var(--danger-soft)",
                borderColor: "rgba(239,68,68,0.3)",
                color: "#fca5a5",
              }}
            >
              {error}
            </div>
          )}
        </form>

        {/* Runs & Trace */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <aside className="nx-panel p-3 space-y-1.5 lg:col-span-4 h-fit">
            <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Run History ({runs.length})
            </div>
            {loading ? (
              <div className="p-3 text-xs" style={{ color: "var(--text-muted)" }}>
                Loading runs…
              </div>
            ) : runs.length === 0 ? (
              <div className="p-3 text-xs" style={{ color: "var(--text-muted)" }}>
                No agent runs yet.
              </div>
            ) : (
              runs.map((run) => {
                const selected = active?.id === run.id;
                return (
                  <div
                    key={run.id}
                    className="flex items-start justify-between gap-2 rounded-lg p-2.5"
                    style={{
                      background: selected ? "var(--accent-soft)" : "transparent",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setActive(run)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="line-clamp-2 text-xs font-medium">{run.goal}</div>
                      <div className="mt-1 flex items-center gap-2 text-[10.5px]" style={{ color: "var(--text-muted)" }}>
                        <span>{run.status}</span>
                        <span>·</span>
                        <span>{run.providerSource === "ollama" ? "Ollama" : "Demo"}</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(run.id)}
                      className="opacity-60 hover:opacity-100"
                      aria-label="Delete agent run"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </aside>

          <section className="space-y-4 lg:col-span-8">
            {!active ? (
              <div className="nx-panel flex flex-col items-center gap-2 p-12 text-center">
                <Bot className="h-9 w-9" style={{ color: "var(--text-muted)" }} />
                <h2 className="text-base font-semibold">Launch your first autonomous task</h2>
                <p className="max-w-sm text-sm" style={{ color: "var(--text-secondary)" }}>
                  Every step, tool call, and output is recorded transparently below.
                </p>
              </div>
            ) : (
              <>
                <div className="nx-panel p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold">Execution Summary</h2>
                    <span
                      className="nx-badge"
                      style={{
                        background:
                          active.providerSource === "ollama" ? "var(--ok-soft)" : "var(--warn-soft)",
                        color:
                          active.providerSource === "ollama" ? "var(--ok)" : "var(--warn)",
                      }}
                    >
                      {active.providerSource === "ollama" ? "Live Ollama" : "Demo Mode"} ·{" "}
                      {active.status}
                    </span>
                  </div>
                  <p className="text-sm font-medium">{active.goal}</p>
                  {active.errorMessage ? (
                    <p className="text-xs" style={{ color: "var(--danger)" }}>
                      {active.errorMessage}
                    </p>
                  ) : (
                    <div
                      className="rounded-lg border p-4"
                      style={{ borderColor: "var(--border-subtle)", background: "var(--bg-canvas)" }}
                    >
                      <MarkdownRenderer content={active.finalAnswer} />
                    </div>
                  )}
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                    Tool Trace ({activeSteps.length} step{activeSteps.length === 1 ? "" : "s"})
                  </h3>
                  {activeSteps.map((step) => (
                    <details
                      key={`${active.id}-step-${step.step}`}
                      className="nx-panel p-3.5"
                      open={step.step <= 2}
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium">
                        <span className="flex items-center gap-2">
                          {step.ok ? (
                            <CheckCircle2 className="h-4 w-4" style={{ color: "var(--ok)" }} />
                          ) : (
                            <XCircle className="h-4 w-4" style={{ color: "var(--danger)" }} />
                          )}
                          <span className="font-mono">
                            Step {step.step}: {step.tool}()
                          </span>
                        </span>
                        <span
                          className="nx-badge"
                          style={{ background: "var(--bg-elevated)", color: "var(--text-muted)" }}
                        >
                          {step.source}
                        </span>
                      </summary>
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <div className="mb-1 text-[10.5px] uppercase" style={{ color: "var(--text-muted)" }}>
                            Input
                          </div>
                          <pre
                            className="max-h-44 overflow-auto rounded-lg border p-2.5 font-mono text-[11px]"
                            style={{ borderColor: "var(--border-subtle)", background: "var(--bg-canvas)" }}
                          >
                            {JSON.stringify(step.input, null, 2)}
                          </pre>
                        </div>
                        <div>
                          <div className="mb-1 text-[10.5px] uppercase" style={{ color: "var(--text-muted)" }}>
                            Output
                          </div>
                          <pre
                            className="max-h-44 overflow-auto rounded-lg border p-2.5 font-mono text-[11px]"
                            style={{ borderColor: "var(--border-subtle)", background: "var(--bg-canvas)" }}
                          >
                            {JSON.stringify(step.output, null, 2)}
                          </pre>
                        </div>
                      </div>
                    </details>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </StudioShell>
  );
}
