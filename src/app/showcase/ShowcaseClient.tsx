"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  Film,
  Gamepad2,
  Globe,
  Layers,
  Loader2,
  Menu,
  MessageSquare,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { NexoraLogo } from "@/components/NexoraLogo";

const NAV_LINKS = [
  { href: "#about", label: "About" },
  { href: "#products", label: "Products" },
  { href: "#technology", label: "Technology" },
  { href: "#developer", label: "Developer" },
  { href: "#contact", label: "Contact" },
];

const TECH_STACK = [
  { name: "Next.js 16", category: "Web Framework", desc: "App Router, Server Components & Route Handlers" },
  { name: "React 19", category: "UI Library", desc: "Interactive client workspaces and streaming UI" },
  { name: "TypeScript 5", category: "Language", desc: "End-to-end static typing across web & API" },
  { name: "Tailwind CSS 4", category: "Styling", desc: "Responsive, dark-first design system" },
  { name: "Flutter & Dart", category: "Mobile App", desc: "Native Android Material 3 application" },
  { name: "Prisma & SQLite", category: "Database", desc: "Relational data modeling and local persistence" },
  { name: "Node.js 22", category: "Runtime", desc: "Production server deployed on Google Cloud Run" },
  { name: "OpenRouter API", category: "AI Routing", desc: "Centralized backend-only multi-model proxy" },
];

const NEXORA_AI_FEATURES = [
  "Multi-model streaming AI chat with Markdown & code rendering",
  "Persistent email/password authentication & saved conversations",
  "Isolated sandboxed App Builder with HTML/CSS/JS live preview & ZIP export",
  "Knowledge Base RAG for document upload and citation search",
  "Autonomous Agent workspace and FFmpeg/TTS Video Studio (self-hosted)",
  "Companion Flutter Android app connected to the same cloud backend",
];

const CLOUD_GAMING_FEATURES = [
  "Concept: stream compatible Android titles from remote environments",
  "Goal: reduce large local game installation requirements",
  "Exploring low-latency input handling and adaptive video streaming",
  "Currently in early research & concept design — not yet released",
];

export function ShowcaseClient() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Contact form state
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("Technology partnership");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, company, email, topic, message, website }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
        fields?: Record<string, string[]>;
      };

      if (!res.ok) {
        setSubmitError(data.error || "Could not send your enquiry. Please try again.");
        if (data.fields) setFieldErrors(data.fields);
        return;
      }

      setSubmitSuccess(
        data.message ||
          "Thank you for reaching out. Your enquiry has been received through our parent/guardian-managed contact channel."
      );
      setName("");
      setCompany("");
      setEmail("");
      setMessage("");
      setWebsite("");
    } catch {
      setSubmitError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#06080f] text-zinc-100 selection:bg-cyan-500/30 selection:text-cyan-100">
      {/* Ambient futuristic background gradients */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-blue-600/15 blur-[120px]" />
        <div className="absolute -right-40 top-20 h-[480px] w-[480px] rounded-full bg-violet-600/15 blur-[120px]" />
        <div className="absolute bottom-0 left-1/3 h-[420px] w-[420px] rounded-full bg-cyan-500/10 blur-[120px]" />
      </div>

      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#06080f]/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5 focus:outline-none">
            <NexoraLogo size={32} />
            <span className="text-base font-bold tracking-tight text-white">NEXORA</span>
          </a>

          <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-zinc-400 transition hover:text-white"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-4 py-1.5 text-sm font-medium text-cyan-200 transition hover:border-cyan-300/60 hover:bg-cyan-500/20"
            >
              Open App
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex items-center justify-center rounded-lg border border-white/10 p-2 text-zinc-300 transition hover:bg-white/5 md:hidden"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-white/10 bg-[#06080f]/95 px-4 pb-5 pt-3 md:hidden">
            <nav className="flex flex-col gap-3">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-2 py-1.5 text-sm font-medium text-zinc-300 transition hover:bg-white/5 hover:text-white"
                >
                  {item.label}
                </a>
              ))}
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-blue-500 via-cyan-400 to-violet-500 px-4 py-2 text-sm font-semibold text-zinc-950"
              >
                Open NEXORA AI
                <ArrowRight className="h-4 w-4" />
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main id="top" className="relative z-10">
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24 lg:pb-28">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-xs font-medium text-cyan-200 backdrop-blur">
                <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                Independent AI &amp; Software Project
              </div>

              <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
                Building the Next Generation of{" "}
                <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-violet-400 bg-clip-text text-transparent">
                  AI Technology.
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
                Exploring AI, software development and innovative digital products.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <a
                  href="#products"
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-500 via-cyan-400 to-violet-500 px-6 py-3 text-sm font-semibold text-zinc-950 shadow-lg shadow-cyan-500/20 transition hover:brightness-110"
                >
                  Explore Our Products
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#contact"
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-3 text-sm font-semibold text-white backdrop-blur transition hover:border-white/30 hover:bg-white/10"
                >
                  Contact Us
                </a>
              </div>
            </div>

            {/* Futuristic Visual Card */}
            <div className="lg:col-span-5">
              <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-white/[0.03] p-5 shadow-2xl shadow-blue-950/40 backdrop-blur-xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                  <div className="flex items-center gap-2.5">
                    <NexoraLogo size={26} />
                    <div>
                      <div className="text-xs font-semibold text-white">NEXORA AI Studio</div>
                      <div className="text-[11px] text-zinc-400">Web &amp; Android Workspace</div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Active
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-blue-500/20 px-3.5 py-2.5 text-xs text-blue-100 ring-1 ring-blue-400/20">
                    Summarize the architecture of NEXORA AI.
                  </div>
                  <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-white/10 bg-white/5 px-3.5 py-3 text-xs leading-relaxed text-zinc-300">
                    NEXORA combines a <span className="text-cyan-300">Next.js 16</span> web studio
                    and a <span className="text-violet-300">Flutter Android</span> app powered by a
                    centralized backend AI proxy.
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2">
                    {[
                      { icon: MessageSquare, label: "AI Chat" },
                      { icon: Code2, label: "Builder" },
                      { icon: Database, label: "RAG Docs" },
                    ].map(({ icon: Icon, label }) => (
                      <div
                        key={label}
                        className="flex flex-col items-center gap-1.5 rounded-xl border border-white/10 bg-black/30 py-3 text-[11px] text-zinc-300"
                      >
                        <Icon className="h-4 w-4 text-cyan-400" />
                        <span>{label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* About NEXORA */}
        <section id="about" className="border-t border-white/10 bg-white/[0.015] py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">
                About NEXORA
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                An independent technology project built in public.
              </h2>
              <p className="text-base leading-relaxed text-zinc-400">
                NEXORA is an independent project exploring how modern AI, clean software
                engineering, and thoughtful design can come together into practical digital tools.
                Every feature shown here reflects what is actively being built, tested, and
                researched — with honest status labels and zero exaggerated claims.
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: Bot,
                  title: "Artificial Intelligence",
                  desc: "Multi-model streaming chat, prompt workflows, and grounded search.",
                },
                {
                  icon: Smartphone,
                  title: "AI-Powered Apps",
                  desc: "Web and Android experiences designed for everyday usability.",
                },
                {
                  icon: Layers,
                  title: "Software Development",
                  desc: "Full-stack architecture with TypeScript, Next.js, Prisma, and Flutter.",
                },
                {
                  icon: Globe,
                  title: "Digital Experiences",
                  desc: "Clean interfaces, responsive layouts, and accessible design patterns.",
                },
              ].map(({ icon: Icon, title, desc }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur transition hover:border-cyan-400/30"
                >
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500/20 to-violet-500/20 ring-1 ring-white/10">
                    <Icon className="h-5 w-5 text-cyan-300" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-white">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Products Showcase */}
        <section id="products" className="border-t border-white/10 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-400">
                Products Showcase
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                What we are building &amp; exploring.
              </h2>
            </div>

            <div className="mt-10 grid gap-8 lg:grid-cols-2">
              {/* Product 1: NEXORA AI */}
              <article className="flex flex-col overflow-hidden rounded-3xl border border-white/15 bg-white/[0.03] backdrop-blur-xl">
                <div className="border-b border-white/10 bg-gradient-to-br from-blue-600/15 via-cyan-500/10 to-violet-600/15 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <NexoraLogo size={36} />
                      <div>
                        <h3 className="text-xl font-bold text-white">NEXORA AI</h3>
                        <p className="text-xs text-zinc-300">Web Studio &amp; Android App</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      Active Development
                    </span>
                  </div>

                  {/* Mock UI Snapshot */}
                  <div className="mt-5 grid grid-cols-2 gap-2.5 rounded-2xl border border-white/10 bg-[#06080f]/80 p-3.5 text-xs">
                    {[
                      { icon: MessageSquare, title: "Streaming Chat", sub: "Multi-model" },
                      { icon: Code2, title: "App Builder", sub: "Sandboxed preview" },
                      { icon: Film, title: "Video Studio", sub: "FFmpeg / TTS" },
                      { icon: Database, title: "RAG Docs", sub: "PDF & Markdown" },
                    ].map(({ icon: Icon, title, sub }) => (
                      <div
                        key={title}
                        className="flex items-center gap-2.5 rounded-xl border border-white/5 bg-white/[0.03] p-2.5"
                      >
                        <Icon className="h-4 w-4 shrink-0 text-cyan-400" />
                        <div className="min-w-0">
                          <div className="truncate font-medium text-white">{title}</div>
                          <div className="truncate text-[10.5px] text-zinc-400">{sub}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <p className="text-sm leading-relaxed text-zinc-300">
                    An AI studio combining streaming chat, coding tools, document search, and a
                    companion Flutter Android app. Designed so users can sign in and start chatting
                    without managing provider API keys on their device.
                  </p>

                  <ul className="mt-5 space-y-2.5 text-sm text-zinc-400">
                    {NEXORA_AI_FEATURES.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-6 flex flex-wrap gap-3 pt-2">
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
                    >
                      Open Live Web App
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/register"
                      className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/10"
                    >
                      Create Account
                    </Link>
                  </div>
                </div>
              </article>

              {/* Product 2: NEXORA Cloud Gaming */}
              <article className="flex flex-col overflow-hidden rounded-3xl border border-white/15 bg-white/[0.03] backdrop-blur-xl">
                <div className="border-b border-white/10 bg-gradient-to-br from-violet-600/15 via-blue-600/10 to-cyan-500/10 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/20 ring-1 ring-violet-400/30">
                        <Gamepad2 className="h-5 w-5 text-violet-300" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-white">NEXORA Cloud Gaming</h3>
                        <p className="text-xs text-zinc-300">Remote Android Streaming Concept</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1 text-xs font-medium text-violet-200">
                      <Cpu className="h-3.5 w-3.5" />
                      Experimental Concept
                    </span>
                  </div>

                  {/* Concept Diagram Card */}
                  <div className="mt-5 flex items-center justify-between rounded-2xl border border-dashed border-violet-400/30 bg-[#06080f]/80 px-5 py-6 text-xs text-zinc-300">
                    <div className="text-center">
                      <Cpu className="mx-auto h-6 w-6 text-violet-400" />
                      <div className="mt-1.5 font-medium text-white">Remote Host</div>
                      <div className="text-[10.5px] text-zinc-500">Concept</div>
                    </div>
                    <div className="h-px flex-1 bg-gradient-to-r from-violet-500/50 via-cyan-400/50 to-blue-500/50 mx-4" />
                    <div className="text-center">
                      <Smartphone className="mx-auto h-6 w-6 text-cyan-400" />
                      <div className="mt-1.5 font-medium text-white">Android Client</div>
                      <div className="text-[10.5px] text-zinc-500">Stream play</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <p className="text-sm leading-relaxed text-zinc-300">
                    An upcoming experimental concept focused on streaming compatible Android games
                    from remote environments so users can try games without downloading and
                    installing full local packages. There is no public release or live demo yet.
                  </p>

                  <ul className="mt-5 space-y-2.5 text-sm text-zinc-400">
                    {CLOUD_GAMING_FEATURES.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-6 pt-2">
                    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-5 py-2.5 text-sm font-medium text-zinc-400">
                      Coming Soon · Research Stage
                    </span>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Technology Stack */}
        <section id="technology" className="border-t border-white/10 bg-white/[0.015] py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">
                Technology
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Built with real, verified tools.
              </h2>
              <p className="text-base text-zinc-400">
                Every technology listed below is actively used inside the NEXORA repository.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {TECH_STACK.map((tech) => (
                <div
                  key={tech.name}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition hover:border-white/25"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                    {tech.category}
                  </div>
                  <div className="mt-1.5 text-base font-bold text-white">{tech.name}</div>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{tech.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Developer Section */}
        <section id="developer" className="border-t border-white/10 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-center gap-8 rounded-3xl border border-white/15 bg-gradient-to-br from-blue-950/30 via-[#0b0f1c] to-violet-950/30 p-8 sm:p-10 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-8">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-400">
                  Developer
                </p>
                <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Built by a young independent developer learning by shipping.
                </h2>
                <p className="text-sm leading-relaxed text-zinc-300 sm:text-base">
                  NEXORA is founded and developed by a young student developer who is learning
                  software engineering, AI systems, and mobile development through hands-on
                  projects. Every milestone is an ongoing learning process focused on writing
                  cleaner code, improving usability, and building responsibly.
                </p>
                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs text-zinc-300">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Business enquiries are reviewed through a parent/guardian-managed channel.
                </div>
              </div>

              <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/30 p-6 text-center lg:col-span-4">
                <NexoraLogo size={54} />
                <div className="mt-4 text-base font-bold text-white">NEXORA Founder</div>
                <div className="mt-1 text-xs text-zinc-400">
                  Independent Developer &amp; Learner
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Company Collaboration & Contact Form */}
        <section id="contact" className="border-t border-white/10 bg-white/[0.015] py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-12 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-5">
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">
                    Company Collaboration
                  </p>
                  <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                    Let&apos;s Build Something Together
                  </h2>
                  <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">
                    Interested in connecting with NEXORA? Use the form to reach out through our
                    parent/guardian-managed contact channel.
                  </p>
                </div>

                <ul className="space-y-3 text-sm text-zinc-300">
                  {[
                    "Technology partnerships",
                    "Product feedback",
                    "Software collaboration",
                    "Business enquiries",
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-cyan-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-7">
                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="space-y-4 rounded-3xl border border-white/15 bg-white/[0.03] p-6 backdrop-blur-xl sm:p-8"
                >
                  {submitSuccess && (
                    <div
                      role="status"
                      className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-3 text-sm text-emerald-200"
                    >
                      {submitSuccess}
                    </div>
                  )}
                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-400/30 bg-red-500/15 px-4 py-3 text-sm text-red-200"
                    >
                      {submitError}
                    </div>
                  )}

                  {/* Honeypot anti-spam field */}
                  <div className="hidden" aria-hidden="true">
                    <label htmlFor="contact-website">Website</label>
                    <input
                      id="contact-website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label htmlFor="contact-name" className="text-xs font-medium text-zinc-300">
                        Name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                      />
                      {fieldErrors.name?.[0] && (
                        <p className="text-xs text-red-300">{fieldErrors.name[0]}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="contact-company" className="text-xs font-medium text-zinc-300">
                        Company
                      </label>
                      <input
                        id="contact-company"
                        type="text"
                        required
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder="Company or organization"
                        className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                      />
                      {fieldErrors.company?.[0] && (
                        <p className="text-xs text-red-300">{fieldErrors.company[0]}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label htmlFor="contact-email" className="text-xs font-medium text-zinc-300">
                        Business Email
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@company.com"
                        className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                      />
                      {fieldErrors.email?.[0] && (
                        <p className="text-xs text-red-300">{fieldErrors.email[0]}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="contact-topic" className="text-xs font-medium text-zinc-300">
                        Enquiry Type
                      </label>
                      <select
                        id="contact-topic"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        className="w-full rounded-xl border border-white/15 bg-[#0a0e1a] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                      >
                        <option>Technology partnership</option>
                        <option>Product feedback</option>
                        <option>Software collaboration</option>
                        <option>Business enquiry</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="contact-message" className="text-xs font-medium text-zinc-300">
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      rows={4}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell us about your partnership, collaboration, or feedback..."
                      className="w-full resize-y rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                    />
                    {fieldErrors.message?.[0] && (
                      <p className="text-xs text-red-300">{fieldErrors.message[0]}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-blue-500 via-cyan-400 to-violet-500 px-6 py-3 text-sm font-semibold text-zinc-950 transition hover:brightness-110 disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {submitting ? "Sending Enquiry..." : "Send Enquiry"}
                  </button>
                  <p className="text-center text-[11.5px] text-zinc-500">
                    Protected against spam · Routed through a parent/guardian-managed review channel
                  </p>
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-zinc-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2.5">
            <NexoraLogo size={22} />
            <span>© 2026 NEXORA · Proprietary Commercial License. All rights reserved.</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#products" className="transition hover:text-zinc-300">
              Products
            </a>
            <a href="#contact" className="transition hover:text-zinc-300">
              Contact
            </a>
            <Link href="/login" className="transition hover:text-zinc-300">
              App Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
