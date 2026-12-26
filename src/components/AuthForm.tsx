"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google Sign-In is not configured on the server yet (add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET).",
  google_cancelled: "Google sign-in was cancelled.",
  google_invalid_state: "Google sign-in session expired. Please try again.",
  google_token_failed: "Could not complete Google authentication. Please try again.",
  google_profile_failed: "Could not read your Google profile. Please try again.",
  google_unverified_email: "Your Google account email must be verified.",
  account_disabled: "This account has been disabled.",
  google_failed: "Google sign-in failed. Please try again.",
};

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oauthErrorCode = searchParams.get("error");
  const oauthError = oauthErrorCode
    ? OAUTH_ERROR_MESSAGES[oauthErrorCode] || "Sign-in failed. Please try again."
    : null;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(oauthError);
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

          <div className="space-y-3">
            <a
              href="/api/auth/google"
              className="nx-btn-secondary flex w-full items-center justify-center gap-2.5 !py-2.5 text-sm font-medium"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Continue with Google
            </a>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t" style={{ borderColor: "var(--border-subtle)" }} />
              <span
                className="mx-3 shrink text-[11px] uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                or continue with email
              </span>
              <div className="flex-grow border-t" style={{ borderColor: "var(--border-subtle)" }} />
            </div>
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
