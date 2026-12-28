"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bot,
  Code2,
  Database,
  Film,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { NexoraLogo } from "./NexoraLogo";
import { useTheme } from "./ThemeProvider";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "USER";
}

interface HealthSummary {
  ollama?: { online: boolean };
  searxng?: { online: boolean };
  ffmpeg?: { available: boolean };
}

const NAV_ITEMS = [
  { href: "/studio", label: "Studio Home", icon: LayoutDashboard },
  { href: "/chat", label: "AI Chat & Search", icon: MessageSquare },
  { href: "/builder", label: "App Builder", icon: Code2 },
  { href: "/video", label: "Video Studio", icon: Film },
  { href: "/knowledge", label: "Knowledge Base", icon: Database },
  { href: "/agent", label: "Autonomous Agent", icon: Bot },
  { href: "/settings", label: "Plugins & Settings", icon: Settings },
  { href: "/showcase", label: "Showcase", icon: Sparkles },
] as const;

export function StudioShell({
  user,
  title,
  subtitle,
  actions,
  children,
  fullBleed = false,
}: {
  user: ShellUser;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  fullBleed?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [health, setHealth] = useState<HealthSummary | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/health", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.services) setHealth(data.services);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      <div
        className="flex h-16 items-center justify-between border-b px-4"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <Link href="/studio" className="flex items-center gap-2.5">
          <NexoraLogo size={28} />
          <div>
            <div className="text-[15px] font-semibold tracking-tight leading-none">
              Nexora
            </div>
            <div
              className="mt-1 text-[10.5px] uppercase tracking-wider leading-none"
              style={{ color: "var(--text-muted)" }}
            >
              Local AI Studio
            </div>
          </div>
        </Link>
        <button
          type="button"
          className="rounded-md p-1.5 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          style={{ color: "var(--text-secondary)" }}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition-colors"
              style={{
                background: active ? "var(--accent-soft)" : "transparent",
                color: active ? "var(--accent-bright)" : "var(--text-secondary)",
              }}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Compact runtime telemetry footer */}
      <div
        className="border-t px-4 py-3 text-[11.5px]"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div
          className="mb-2 font-medium uppercase tracking-wider"
          style={{ color: "var(--text-muted)" }}
        >
          Local Runtimes
        </div>
        <div className="space-y-1.5">
          {[
            { label: "Ollama", ok: health?.ollama?.online },
            { label: "SearXNG", ok: health?.searxng?.online },
            { label: "FFmpeg", ok: health?.ffmpeg?.available },
          ].map((svc) => (
            <div key={svc.label} className="flex items-center justify-between">
              <span style={{ color: "var(--text-secondary)" }}>{svc.label}</span>
              <span
                className="font-mono text-[11px]"
                style={{
                  color:
                    svc.ok === undefined
                      ? "var(--text-muted)"
                      : svc.ok
                      ? "var(--ok)"
                      : "var(--warn)",
                }}
              >
                {svc.ok === undefined ? "…" : svc.ok ? "online" : "offline"}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div
        className="border-t p-3"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5">
          <div className="min-w-0">
            <div className="truncate text-[13px] font-medium">{user.name}</div>
            <div
              className="truncate text-[11px]"
              style={{ color: "var(--text-muted)" }}
            >
              {user.email} · {user.role}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            className="nx-btn-ghost shrink-0 !p-2"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={`flex w-full ${fullBleed ? "h-screen overflow-hidden" : "min-h-screen"}`}
      style={{ background: "var(--bg-canvas)", color: "var(--text-primary)" }}
    >
      {/* Desktop sidebar */}
      <aside
        className="hidden w-64 shrink-0 border-r lg:block"
        style={{
          borderColor: "var(--border-subtle)",
          background: "var(--bg-sidebar)",
        }}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            className="relative z-10 h-full w-64 border-r"
            style={{
              borderColor: "var(--border-subtle)",
              background: "var(--bg-sidebar)",
            }}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className={`flex min-w-0 flex-1 flex-col ${fullBleed ? "min-h-0 overflow-hidden" : ""}`}>
        <header
          className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b px-3 sm:gap-3 sm:px-6"
          style={{
            borderColor: "var(--border-subtle)",
            background: "var(--bg-sidebar)",
          }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              className="shrink-0 rounded-lg p-2 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              style={{
                border: "1px solid var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-[15px] font-semibold tracking-tight sm:text-[17px]">
                {title}
              </h1>
              {subtitle && (
                <p
                  className="hidden truncate text-[12px] sm:block"
                  style={{ color: "var(--text-muted)" }}
                >
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {health && !health.ollama?.online && (
              <Link
                href="/settings"
                className="nx-badge hidden md:inline-flex"
                style={{
                  background: "var(--warn-soft)",
                  color: "var(--warn)",
                  borderColor: "rgba(245, 158, 11, 0.25)",
                }}
                title="Ollama is offline — demo fallback active"
              >
                Demo Fallback Active
              </Link>
            )}
            {actions}
            <button
              type="button"
              onClick={toggleTheme}
              className="nx-btn-ghost !p-2"
              aria-label="Toggle color theme"
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        <main
          className={
            fullBleed
              ? "flex min-h-0 flex-1 flex-col overflow-hidden"
              : "mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6"
          }
        >
          {children}
        </main>
      </div>
    </div>
  );
}
