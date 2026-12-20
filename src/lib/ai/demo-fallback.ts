import type { SearchResult } from "./searxng";
import type { ConversationMode } from "../constants";

export function buildDemoSearchResults(query: string): SearchResult[] {
  const encoded = encodeURIComponent(query);
  return [
    {
      title: `[Demo Offline] Self-hosted overview for "${query.slice(0, 60)}"`,
      url: `https://example.org/nexora-demo/search?q=${encoded}`,
      snippet:
        "SearXNG is currently offline, so Nexora returned this labeled offline demo source. Start SearXNG via Docker Compose or update SEARXNG_BASE_URL in Settings to enable live web results.",
      engine: "nexora-demo",
    },
    {
      title: "[Demo Offline] Local Ollama Runtime Documentation",
      url: "https://ollama.com/library",
      snippet:
        "Pull models like llama3.2, qwen2.5-coder, and nomic-embed-text inside your self-hosted Ollama container to run chat, coding, and vector embeddings locally.",
      engine: "nexora-demo",
    },
    {
      title: "[Demo Offline] FFmpeg Filter & Media Pipeline Reference",
      url: "https://ffmpeg.org/documentation.html",
      snippet:
        "Nexora Video Studio uses real local FFmpeg and espeak-ng binaries to compose scenes, captions, and voiceovers into H.264/AAC MP4 files even when LLM services are offline.",
      engine: "nexora-demo",
    },
  ];
}

export function buildDemoChatResponse(params: {
  prompt: string;
  mode: ConversationMode;
  model: string;
  citations?: SearchResult[];
  ragSnippets?: Array<{ title: string; content: string; score: number }>;
}): string {
  const { prompt, mode, model, citations = [], ragSnippets = [] } = params;
  const header =
    "> **Offline Demo Mode** — Ollama is currently unreachable, so this response was generated locally by Nexora's deterministic fallback adapter. Start Ollama (or run `docker compose up`) to switch to live `" +
    model +
    "` inference.\n\n";

  if (mode === "RAG") {
    if (ragSnippets.length === 0) {
      return (
        header +
        `I searched your Nexora Knowledge Base for **"${prompt.slice(0, 120)}"**, but no matching chunks were found yet.\n\n` +
        "Upload a `.pdf`, `.txt`, or `.md` file on the **Knowledge Base** page and retry your query."
      );
    }
    const summary = ragSnippets
      .map(
        (s, i) =>
          `${i + 1}. **${s.title}** (score ${(s.score * 100).toFixed(0)}%)\n   > ${s.content
            .replace(/\s+/g, " ")
            .slice(0, 220)}...`
      )
      .join("\n\n");
    return (
      header +
      `Here are the top matching passages retrieved from your local Knowledge Base for **"${prompt.slice(0, 120)}"**:\n\n${summary}\n\n` +
      "Once Ollama is online, Nexora will synthesize these retrieved chunks into a full grounded answer."
    );
  }

  if (mode === "SEARCH") {
    const refs = citations
      .map((c, i) => `- [${i + 1}] **${c.title}** — ${c.snippet}`)
      .join("\n");
    return (
      header +
      `Grounded research preview for **"${prompt.slice(0, 120)}"**:\n\n${refs || "- No search results available."}\n\n` +
      "Connect a live SearXNG instance and Ollama model in **Settings** for real-time web synthesis."
    );
  }

  const lower = prompt.toLowerCase();
  if (lower.includes("code") || lower.includes("function") || lower.includes("api") || lower.includes("typescript")) {
    return (
      header +
      `Here is a structured TypeScript example addressing **"${prompt.slice(0, 100)}"**:\n\n` +
      "```ts\n" +
      "export interface TaskResult<T> {\n" +
      "  ok: boolean;\n" +
      "  data?: T;\n" +
      "  error?: string;\n" +
      "}\n\n" +
      "export async function runSafely<T>(fn: () => Promise<T>): Promise<TaskResult<T>> {\n" +
      "  try {\n" +
      "    const data = await fn();\n" +
      "    return { ok: true, data };\n" +
      "  } catch (err) {\n" +
      "    return { ok: false, error: err instanceof Error ? err.message : 'Unknown error' };\n" +
      "  }\n" +
      "}\n" +
      "```\n\n" +
      "**Key safeguards:** explicit typed errors, zero silent failures, and easy testability."
    );
  }

  return (
    header +
    `Received your prompt: **"${prompt.slice(0, 140)}"**\n\n` +
    "### Suggested next steps inside Nexora\n" +
    "- **Chat / Live AI:** Connect Ollama (`" +
    model +
    "`) via Docker Compose or local install.\n" +
    "- **App Builder:** Open **Builder** to generate multi-file HTML/CSS/JS apps with live sandboxed preview and ZIP export.\n" +
    "- **Video Studio:** Open **Video** to build a storyboard and render real H.264 MP4 videos using local FFmpeg + `espeak-ng`.\n" +
    "- **Knowledge Base:** Upload `.md`, `.txt`, or `.pdf` documents for real lexical/vector RAG search."
  );
}

export interface GeneratedFile {
  path: string;
  content: string;
}

export function buildDemoGeneratedFiles(prompt: string): {
  summary: string;
  files: GeneratedFile[];
} {
  const safeTitle = prompt
    .replace(/[<>&"']/g, "")
    .trim()
    .slice(0, 48) || "Nexora Interactive App";

  return {
    summary:
      "Offline Demo Mode: generated a functional interactive starter app locally because Ollama is unreachable. Connect Ollama (qwen2.5-coder:7b) for custom LLM generation.",
    files: [
      {
        path: "index.html",
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="shell">
    <header class="header">
      <div class="brand">
        <span class="dot"></span>
        <span>${safeTitle}</span>
      </div>
      <span class="tag">Built with Nexora</span>
    </header>

    <section class="hero">
      <h1>Workspace Ready</h1>
      <p>Generated from prompt: "${safeTitle}". Add items, filter progress, and inspect live state updates below.</p>
      <form id="item-form" class="composer">
        <input id="item-input" type="text" placeholder="Add a new item or milestone..." required maxlength="100" />
        <button type="submit">Add Item</button>
      </form>
    </section>

    <section class="stats">
      <div class="stat"><strong id="stat-total">0</strong><span>Total</span></div>
      <div class="stat"><strong id="stat-done">0</strong><span>Completed</span></div>
      <div class="stat"><strong id="stat-open">0</strong><span>Remaining</span></div>
    </section>

    <section class="list-wrap">
      <ul id="item-list" class="list"></ul>
    </section>
  </main>
  <script src="app.js"></script>
</body>
</html>
`,
      },
      {
        path: "styles.css",
        content: `:root {
  color-scheme: dark;
  --bg: #090d16;
  --panel: #111827;
  --border: #1f2937;
  --text: #f3f4f6;
  --muted: #9ca3af;
  --accent: #06b6d4;
  --accent-hover: #22d3ee;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: Inter, system-ui, -apple-system, sans-serif;
  background: var(--bg);
  color: var(--text);
  min-height: 100vh;
}
.shell { max-width: 780px; margin: 0 auto; padding: 32px 20px; }
.header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 36px; }
.brand { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 16px; }
.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--accent); display: inline-block; }
.tag { font-size: 12px; color: var(--muted); border: 1px solid var(--border); padding: 4px 10px; border-radius: 999px; }
.hero h1 { font-size: 32px; letter-spacing: -0.03em; margin: 0 0 10px; }
.hero p { color: var(--muted); line-height: 1.5; margin: 0 0 20px; }
.composer { display: flex; gap: 10px; flex-wrap: wrap; }
.composer input {
  flex: 1; min-width: 220px; background: var(--panel); border: 1px solid var(--border);
  color: var(--text); padding: 12px 14px; border-radius: 10px; font-size: 14px;
}
.composer input:focus { outline: none; border-color: var(--accent); }
.composer button {
  background: var(--accent); color: #041016; border: none; padding: 12px 20px;
  border-radius: 10px; font-weight: 600; cursor: pointer;
}
.composer button:hover { background: var(--accent-hover); }
.stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 24px 0; }
.stat { background: var(--panel); border: 1px solid var(--border); border-radius: 12px; padding: 16px; }
.stat strong { display: block; font-size: 24px; color: var(--accent); }
.stat span { font-size: 12px; color: var(--muted); }
.list { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
.list li {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px;
}
.item-left { display: flex; align-items: center; gap: 10px; cursor: pointer; }
.item-left.done span { text-decoration: line-through; color: var(--muted); }
.del-btn { background: transparent; border: 1px solid var(--border); color: var(--muted); padding: 4px 10px; border-radius: 6px; cursor: pointer; }
.del-btn:hover { color: #f87171; border-color: #7f1d1d; }
`,
      },
      {
        path: "app.js",
        content: `const items = [
  { id: 1, label: "Review generated layout & responsive styles", done: true },
  { id: 2, label: "Connect local Ollama coder model in Settings", done: false },
  { id: 3, label: "Export project as a standalone ZIP archive", done: false },
];

const form = document.getElementById("item-form");
const input = document.getElementById("item-input");
const list = document.getElementById("item-list");
const statTotal = document.getElementById("stat-total");
const statDone = document.getElementById("stat-done");
const statOpen = document.getElementById("stat-open");

function render() {
  list.innerHTML = "";
  const doneCount = items.filter((i) => i.done).length;
  statTotal.textContent = String(items.length);
  statDone.textContent = String(doneCount);
  statOpen.textContent = String(items.length - doneCount);

  items.forEach((item) => {
    const li = document.createElement("li");
    const left = document.createElement("label");
    left.className = "item-left" + (item.done ? " done" : "");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = item.done;
    checkbox.addEventListener("change", () => {
      item.done = !item.done;
      render();
    });

    const span = document.createElement("span");
    span.textContent = item.label;
    left.appendChild(checkbox);
    left.appendChild(span);

    const del = document.createElement("button");
    del.className = "del-btn";
    del.textContent = "Remove";
    del.addEventListener("click", () => {
      const idx = items.findIndex((x) => x.id === item.id);
      if (idx >= 0) items.splice(idx, 1);
      render();
    });

    li.appendChild(left);
    li.appendChild(del);
    list.appendChild(li);
  });
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const value = input.value.trim();
  if (!value) return;
  items.unshift({ id: Date.now(), label: value, done: false });
  input.value = "";
  render();
});

render();
`,
      },
    ],
  };
}

export interface GeneratedScene {
  orderIndex: number;
  title: string;
  narration: string;
  caption: string;
  durationSec: number;
  bgColor: string;
  accentColor: string;
}

export function buildDemoStoryboard(title: string, prompt: string): GeneratedScene[] {
  const rawTopic = (prompt || title).replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");
  const topic = rawTopic.slice(0, 96);
  let caption = topic;
  if (caption.length > 70) {
    const cut = caption.lastIndexOf(" ", 68);
    caption = (cut > 30 ? caption.slice(0, cut) : caption.slice(0, 68)).replace(/[,;:\s]+$/, "") + "…";
  }
  const cleanTitle = title.trim().slice(0, 48) || "Nexora Presentation";
  return [
    {
      orderIndex: 0,
      title: cleanTitle,
      narration: `Welcome to ${cleanTitle}. Today we explore ${topic}.`,
      caption,
      durationSec: 4,
      bgColor: "#0a101d",
      accentColor: "#06b6d4",
    },
    {
      orderIndex: 1,
      title: "The Challenge",
      narration:
        "Modern teams need fast, private AI workflows without sending sensitive code or internal documents to external servers.",
      caption: "Private, fast, local-first AI workflows",
      durationSec: 4.5,
      bgColor: "#0f172a",
      accentColor: "#38bdf8",
    },
    {
      orderIndex: 2,
      title: "How Nexora Solves It",
      narration:
        "Nexora brings chat, grounded web search, code generation, local document retrieval, and video rendering into one self-hosted studio.",
      caption: "Chat · Search · Builder · RAG · Video",
      durationSec: 5,
      bgColor: "#0b1926",
      accentColor: "#14b8a6",
    },
    {
      orderIndex: 3,
      title: "Ready to Build",
      narration:
        "Deploy locally with Docker Compose, connect your own Ollama models, and keep full control over every byte.",
      caption: "Self-hosted on your own hardware",
      durationSec: 4,
      bgColor: "#090d16",
      accentColor: "#22d3ee",
    },
  ];
}
