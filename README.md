# Nexora — Self-Hosted AI Studio

**Owner & Maintainer:** Harjot Singh Riar (`jothsinghhar-lgtm` · `jothsinghhar@gmail.com`)  
**License:** Proprietary Commercial License — All rights reserved. See [LICENSE](./LICENSE).

> **For Companies:** Want to deploy, white-label, or license Nexora for your organization? Contact **Harjot Singh Riar** at `jothsinghhar@gmail.com` for a Commercial License Agreement.

Nexora is a private, self-hosted AI studio built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **Prisma**, and **SQLite**. It unifies:

1. **AI Chat & Grounded Web Search** (`/chat`) — Streaming Ollama inference, multi-model selector, saved threads, markdown/code rendering, SearXNG cited web research, and RAG document mode.
2. **App Builder & Code Studio** (`/builder`) — Multi-file HTML/CSS/JS workspace editor, AI multi-file generation, isolated `iframe` sandbox preview (`Desktop / Tablet / Mobile`), and real ZIP export.
3. **Video Studio** (`/video`) — Storyboard builder, scene image uploads, local `espeak-ng` TTS voiceover, real **FFmpeg** H.264/AAC MP4 export, inline player, and download.
4. **Knowledge Base (RAG)** (`/knowledge`) — Upload `.pdf`, `.txt`, `.md`, `.csv`, and `.json` files, overlapping chunk indexing, Ollama vector embeddings with lexical TF-IDF fallback, and retrieval tester.
5. **Autonomous Agent Mode** (`/agent`) — Bounded tool-calling runs (`web_search`, SSRF-safe `fetch_url`, `rag_search`, workspace file read/write, storyboard creation) with zero arbitrary host shell execution.
6. **Settings & Admin Console** (`/settings`) — Live runtime diagnostics, dark/light theme toggle, admin service endpoint config, user RBAC management, and audit logs.

> **Offline Demo Fallback:** When Ollama or SearXNG are unreachable and `DEMO_FALLBACK_ENABLED="true"`, Nexora remains explorable via clearly labeled **Demo Mode** responses instead of faking live AI output. Local SQLite persistence, App Builder sandbox/ZIP export, Knowledge Base RAG search, and FFmpeg + `espeak-ng` MP4 rendering execute natively without Ollama.

## Quick Start (Local Development)

Prerequisites: Node.js 22+, `pnpm`, and optionally `ffmpeg` + `espeak-ng` for MP4 video rendering.

```bash
cp .env.example .env
# Generate a real SESSION_SECRET in .env:
# openssl rand -hex 32

pnpm install
pnpm db:push
pnpm db:seed
pnpm dev
```

Open `http://localhost:3000` and sign in with your seeded local account (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from `.env`; defaults in `prisma/seed.ts` are intended for local dev only — change immediately before exposing on any network).

## Full Self-Hosted Stack (Docker Compose)

```bash
cp .env.example .env
# Set strong random SESSION_SECRET and SEARXNG_SECRET values in .env
docker compose up -d --build

# Pull local Ollama models into the Ollama container:
docker exec -it nexora-ollama ollama pull llama3.2:latest
docker exec -it nexora-ollama ollama pull qwen2.5-coder:7b
docker exec -it nexora-ollama ollama pull nomic-embed-text:latest
```

## Verification Commands

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```
