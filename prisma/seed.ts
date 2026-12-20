import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { getProjectTemplate } from "../src/lib/builder/templates";
import { buildDemoStoryboard } from "../src/lib/ai/demo-fallback";
import { chunkText } from "../src/lib/ai/rag";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@nexora.local").toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "NexoraAdmin123!";
  const userEmail = (process.env.SEED_USER_EMAIL || "user@nexora.local").toLowerCase();
  const userPassword = process.env.SEED_USER_PASSWORD || "NexoraUser123!";

  const adminHash = await bcrypt.hash(adminPassword, 10);
  const userHash = await bcrypt.hash(userPassword, 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      name: "Nexora Admin",
      passwordHash: adminHash,
      role: "ADMIN",
      active: true,
    },
  });

  await prisma.user.upsert({
    where: { email: userEmail },
    update: {},
    create: {
      email: userEmail,
      name: "Workspace Member",
      passwordHash: userHash,
      role: "USER",
      active: true,
    },
  });

  // Seed default runtime settings only if absent.
  const defaultSettings: Array<[string, string]> = [
    ["ollamaBaseUrl", process.env.OLLAMA_BASE_URL || "http://localhost:11434"],
    ["searxngBaseUrl", process.env.SEARXNG_BASE_URL || "http://localhost:8080"],
    ["defaultChatModel", process.env.DEFAULT_CHAT_MODEL || "llama3.2:latest"],
    ["defaultCodeModel", process.env.DEFAULT_CODE_MODEL || "qwen2.5-coder:7b"],
    ["defaultEmbedModel", process.env.DEFAULT_EMBED_MODEL || "nomic-embed-text:latest"],
    ["allowRegistration", process.env.ALLOW_REGISTRATION || "true"],
    ["demoFallbackEnabled", process.env.DEMO_FALLBACK_ENABLED || "true"],
  ];

  for (const [key, value] of defaultSettings) {
    await prisma.appSetting.upsert({
      where: { key },
      update: {},
      create: { key, value },
    });
  }

  // Seed sample App Builder project for admin.
  const existingProj = await prisma.project.findFirst({ where: { userId: admin.id } });
  if (!existingProj) {
    await prisma.project.create({
      data: {
        userId: admin.id,
        name: "Nexora Pulse Dashboard",
        description: "Interactive self-hosted telemetry starter app.",
        framework: "html-js",
        files: {
          create: getProjectTemplate("dashboard", "Nexora Pulse"),
        },
      },
    });
  }

  // Seed sample Knowledge Base RAG doc for admin.
  const existingDoc = await prisma.document.findFirst({ where: { userId: admin.id } });
  if (!existingDoc) {
    const sampleText = `# Nexora Architecture & Security Guide

Nexora is a self-hosted AI studio built with Next.js App Router, TypeScript, Tailwind CSS, Prisma, and SQLite.

## AI Runtime Integrations
- Ollama serves local chat, coding, and embedding models over HTTP at OLLAMA_BASE_URL.
- SearXNG provides privacy-respecting JSON web search citations at SEARXNG_BASE_URL.
- Video Studio renders real H.264/AAC MP4 files using local FFmpeg and espeak-ng binaries via execFile (never shell concatenation).

## Security Controls
- Session tokens are generated with 32 random bytes, HMAC-SHA256 hashed in SQLite, and stored in HttpOnly SameSite=Lax cookies.
- Automated web page fetching blocks loopback, RFC1918 private, and link-local metadata IP ranges to prevent SSRF.
- App Builder previews render inside a sandboxed iframe (sandbox="allow-scripts") with zero access to host cookies or APIs.
- All file paths are strictly normalized to block path traversal attacks.`;

    const chunks = chunkText(sampleText);
    const doc = await prisma.document.create({
      data: {
        userId: admin.id,
        title: "Nexora Architecture & Security Guide",
        filename: "nexora-architecture.md",
        mimeType: "text/markdown",
        sizeBytes: Buffer.byteLength(sampleText, "utf8"),
        chunkCount: chunks.length,
        embedMode: "lexical",
        status: "READY",
      },
    });
    await prisma.documentChunk.createMany({
      data: chunks.map((content, chunkIndex) => ({
        documentId: doc.id,
        userId: admin.id,
        chunkIndex,
        content,
      })),
    });
  }

  // Seed sample Conversation for admin.
  const existingConv = await prisma.conversation.findFirst({ where: { userId: admin.id } });
  if (!existingConv) {
    await prisma.conversation.create({
      data: {
        userId: admin.id,
        title: "Welcome to Nexora Studio",
        mode: "CHAT",
        model: process.env.DEFAULT_CHAT_MODEL || "llama3.2:latest",
        messages: {
          create: [
            {
              role: "user",
              content: "What can I run locally inside Nexora?",
            },
            {
              role: "assistant",
              content:
                "Welcome to **Nexora**! You can run:\n\n" +
                "- **AI Chat & Search:** Stream local Ollama models or switch to SearXNG cited web research.\n" +
                "- **App Builder:** Generate multi-file HTML/CSS/JS apps, preview in an isolated iframe, and export as ZIP.\n" +
                "- **Video Studio:** Edit storyboards and render real H.264/AAC MP4 videos with FFmpeg + `espeak-ng`.\n" +
                "- **Knowledge Base (RAG):** Index PDF, Markdown, TXT, CSV, and JSON files locally.\n" +
                "- **Autonomous Agent:** Run bounded tool-calling steps across your workspace.",
              metaJson: JSON.stringify({ providerSource: "demo", model: "seed" }),
            },
          ],
        },
      },
    });
  }

  // Seed sample Video Storyboard for admin.
  const existingVideo = await prisma.videoProject.findFirst({ where: { userId: admin.id } });
  if (!existingVideo) {
    await prisma.videoProject.create({
      data: {
        userId: admin.id,
        title: "Nexora Platform Intro",
        prompt: "Overview of private self-hosted AI chat, web search, app building, RAG, and MP4 rendering.",
        aspectRatio: "16:9",
        voiceEnabled: true,
        status: "DRAFT",
        scenes: {
          create: buildDemoStoryboard(
            "Nexora Platform Intro",
            "Overview of private self-hosted AI chat, search, code studio, RAG, and FFmpeg video."
          ),
        },
      },
    });
  }

  console.log("Seed completed successfully.");
  console.log(`Admin account ready: ${adminEmail}`);
  console.log(`User account ready:  ${userEmail}`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
