"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bot,
  Code2,
  Database,
  Film,
  Globe,
  Loader2,
  MessageSquare,
} from "lucide-react";
import { NexoraLogo } from "./NexoraLogo";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(false);

  const isRegister = mode === "register";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setLoading(true);

    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister ? { name, email, password } : { email, password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        fields?: Record<string, string[]>;
      };

      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        if (data.fields) setFieldErrors(data.fields);
        return;
      }

      router.push("/studio");
      router.refresh();
    } catch {
      setError("Network error. Please verify the server is running.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="grid min-h-screen w-full lg:grid-cols-12"
      style={{ background: "var(--bg-canvas)", color: "var(--text-primary)" }}
    >
      {/* Left Brand Panel */}
      <section
        className="hidden flex-col justify-between border-r p-10 lg:col-span-6 lg:flex xl:col-span-7"
        style={{
          background: "var(--bg-sidebar)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex items-center gap-3">
          <NexoraLogo size={34} />
          <div>
            <div className="text-lg font-semibold tracking-tight">Nexora</div>
            <div className="text-xs" style={{ color: "var(--text-muted)" }}>
              Self-Hosted AI Studio
            </div>
          </div>
        </div>

        <div className="max-w-xl space-y-8">
          <div className="space-y-4">
            <h1 className="text-4xl font-semibold tracking-tight leading-tight">
              Run local models, build apps, search the web, and render video on
              your own hardware.
            </h1>
            <p
              className="text-[15px] leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              One private workspace integrating Ollama inference, SearXNG
              grounded search, sandboxed multi-file coding, local document RAG,
              autonomous agents, and FFmpeg MP4 rendering.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3.5 text-[13px]">
            {[
              { icon: MessageSquare, label: "Ollama Streaming Chat" },
              { icon: Globe, label: "SearXNG Cited Search" },
              { icon: Code2, label: "Sandboxed App Builder" },
              { icon: Film, label: "FFmpeg + TTS Video Studio" },
              { icon: Database, label: "Local PDF & Doc RAG" },
              { icon: Bot, label: "Tool-Calling Agent Mode" },
            ].map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5"
                style={{
                  borderColor: "var(--border-subtle)",
                  background: "var(--bg-surface)",
                  color: "var(--text-secondary)",
                }}
              >
                <Icon className="h-4 w-4 shrink-0" style={{ color: "var(--accent-bright)" }} />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs" style={{ color: "var(--text-muted)" }}>
          Local SQLite storage · HttpOnly session cookies · Zero third-party telemetry
        </div>
      </section>

      {/* Right Form Panel */}
      <section className="flex flex-col items-center justify-center px-5 py-12 lg:col-span-6 xl:col-span-5">
        <div className="w-full max-w-sm space-y-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <NexoraLogo size={30} />
            <span className="text-base font-semibold tracking-tight">Nexora</span>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-semibold tracking-tight">
              {isRegister ? "Create your workspace account" : "Sign in to Nexora"}
            </h2>
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              {isRegister
                ? "Local account stored securely in your Nexora SQLite database."
                : "Access your local chats, code projects, documents, and videos."}
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-lg border px-3.5 py-2.5 text-sm"
                style={{
                  background: "var(--danger-soft)",
                  borderColor: "rgba(239,68,68,0.3)",
                  color: "#fca5a5",
                }}
              >
                {error}
              </div>
            )}

            {isRegister && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="block text-xs font-medium">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="nx-input"
                  required
                />
                {fieldErrors.name?.[0] && (
                  <p className="text-xs" style={{ color: "var(--danger)" }}>
                    {fieldErrors.name[0]}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-xs font-medium">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@nexora.local"
                className="nx-input"
                required
              />
              {fieldErrors.email?.[0] && (
                <p className="text-xs" style={{ color: "var(--danger)" }}>
                  {fieldErrors.email[0]}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="block text-xs font-medium">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={isRegister ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? "At least 8 characters with letters & numbers" : "Enter your password"}
                className="nx-input"
                required
              />
              {fieldErrors.password?.[0] && (
                <p className="text-xs" style={{ color: "var(--danger)" }}>
                  {fieldErrors.password[0]}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="nx-btn-primary w-full !py-2.5"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {isRegister ? "Create Account" : "Sign In"}
            </button>
          </form>

          <p className="text-center text-sm" style={{ color: "var(--text-secondary)" }}>
            {isRegister ? "Already have an account? " : "Need an account? "}
            <Link
              href={isRegister ? "/login" : "/register"}
              className="font-medium hover:underline"
              style={{ color: "var(--accent-bright)" }}
            >
              {isRegister ? "Sign in" : "Create one"}
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
