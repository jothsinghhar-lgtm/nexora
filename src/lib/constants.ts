export const APP_NAME = "Nexora";
export const OWNER_EMAIL = (process.env.OWNER_EMAIL || "jothsinghhar@gmail.com")
  .trim()
  .toLowerCase();
export const SESSION_COOKIE_NAME = "nexora_session";
export const SESSION_TTL_DAYS = 14;

export const USER_ROLES = ["ADMIN", "USER"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const CONVERSATION_MODES = ["CHAT", "SEARCH", "RAG", "AGENT"] as const;
export type ConversationMode = (typeof CONVERSATION_MODES)[number];

export const ASPECT_RATIOS = ["16:9", "9:16", "1:1"] as const;
export type AspectRatio = (typeof ASPECT_RATIOS)[number];

export const DEFAULT_MODELS = [
  "llama3.2:latest",
  "qwen2.5-coder:7b",
  "deepseek-r1:8b",
  "mistral:7b",
  "gemma2:9b",
] as const;

export const PROMPT_TEMPLATES = [
  {
    id: "arch",
    label: "System Architecture",
    mode: "CHAT" as ConversationMode,
    prompt:
      "Design a scalable, self-hosted architecture for a real-time collaborative note-taking app using SQLite, WebSockets, and local backups. Include trade-offs and security risks.",
  },
  {
    id: "search-brief",
    label: "Web Research Brief",
    mode: "SEARCH" as ConversationMode,
    prompt:
      "Compare open-source local LLM runtimes (Ollama, llama.cpp, vLLM) for CPU and single-GPU self-hosting with citations and key trade-offs.",
  },
  {
    id: "rag-qa",
    label: "Query Knowledge Base",
    mode: "RAG" as ConversationMode,
    prompt:
      "Summarize the key architectural decisions, security rules, and deployment commands documented in my uploaded Nexora notes.",
  },
  {
    id: "code-review",
    label: "Security Code Review",
    mode: "CHAT" as ConversationMode,
    prompt:
      "Review a Node.js file-upload handler for path traversal, MIME spoofing, SSRF, and resource exhaustion vulnerabilities, and provide a hardened TypeScript version.",
  },
] as const;

export const SETTING_KEYS = [
  "ollamaBaseUrl",
  "searxngBaseUrl",
  "defaultChatModel",
  "defaultCodeModel",
  "defaultEmbedModel",
  "allowRegistration",
  "demoFallbackEnabled",
] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];
