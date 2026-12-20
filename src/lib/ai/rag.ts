import { prisma } from "../db";
import { getRuntimeConfig } from "./config";
import { ollamaEmbedText } from "./ollama";

export interface ExtractedDocument {
  text: string;
  mimeType: string;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
  "have", "has", "had", "not", "but", "you", "your", "can", "will", "into",
  "about", "what", "when", "where", "which", "how", "who", "use", "using",
]);

export async function extractTextFromUpload(
  buffer: Buffer,
  filename: string,
  mimeType: string
): Promise<ExtractedDocument> {
  const lower = filename.toLowerCase();

  if (lower.endsWith(".pdf") || mimeType === "application/pdf") {
    // Direct lib import avoids pdf-parse index.js reading a missing test PDF path.
    const pdfParseModule = await import("pdf-parse/lib/pdf-parse.js");
    const parsePdf =
      typeof pdfParseModule.default === "function"
        ? pdfParseModule.default
        : (pdfParseModule as unknown as (data: Buffer) => Promise<{ text: string }>);
    const parsed = await parsePdf(buffer);
    return { text: parsed.text.trim(), mimeType: "application/pdf" };
  }

  const allowedTextExts = [".txt", ".md", ".markdown", ".csv", ".json", ".log"];
  if (
    allowedTextExts.some((ext) => lower.endsWith(ext)) ||
    mimeType.startsWith("text/") ||
    mimeType === "application/json"
  ) {
    return {
      text: buffer.toString("utf8").trim(),
      mimeType: mimeType || "text/plain",
    };
  }

  throw new Error("Unsupported file type. Upload PDF, TXT, MD, CSV, or JSON files.");
}

export function chunkText(text: string, maxChars = 900, overlapChars = 150): string[] {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];

  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    let end = Math.min(start + maxChars, normalized.length);
    if (end < normalized.length) {
      const lastPara = normalized.lastIndexOf("\n\n", end);
      const lastSpace = normalized.lastIndexOf(" ", end);
      if (lastPara > start + Math.floor(maxChars * 0.5)) {
        end = lastPara;
      } else if (lastSpace > start + Math.floor(maxChars * 0.6)) {
        end = lastSpace;
      }
    }
    const piece = normalized.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= normalized.length) break;
    start = Math.max(start + 1, end - overlapChars);
  }

  return chunks.slice(0, 200);
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export function computeLexicalScore(query: string, chunk: string): number {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0) return 0;
  const chunkTokens = tokenize(chunk);
  if (chunkTokens.length === 0) return 0;

  const freq = new Map<string, number>();
  for (const t of chunkTokens) {
    freq.set(t, (freq.get(t) ?? 0) + 1);
  }

  const lowerChunk = chunk.toLowerCase();
  const lowerQuery = query.toLowerCase().trim();
  let matched = 0;
  let tfScore = 0;

  for (const qt of new Set(queryTokens)) {
    const count = freq.get(qt) ?? 0;
    if (count > 0) {
      matched += 1;
      tfScore += count / (count + 1.5);
    }
  }

  const coverage = matched / new Set(queryTokens).size;
  const phraseBonus = lowerQuery.length > 4 && lowerChunk.includes(lowerQuery) ? 0.3 : 0;
  return Math.min(1, coverage * 0.65 + (tfScore / Math.max(1, new Set(queryTokens).size)) * 0.35 + phraseBonus);
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : Math.max(0, dot / denom);
}

export async function indexDocumentForUser(params: {
  userId: string;
  title: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  text: string;
}) {
  const chunks = chunkText(params.text);
  if (chunks.length === 0) {
    throw new Error("No readable text content found in the uploaded file.");
  }

  const config = await getRuntimeConfig();
  let usedOllamaEmbeddings = false;
  const embeddings: Array<string | null> = [];

  // Try embedding first chunk to test if Ollama embeddings are live.
  const firstVec = await ollamaEmbedText({
    baseUrl: config.ollamaBaseUrl,
    model: config.defaultEmbedModel,
    text: chunks[0],
    timeoutMs: 3000,
  });

  if (firstVec) {
    usedOllamaEmbeddings = true;
    embeddings.push(JSON.stringify(firstVec));
    for (let i = 1; i < chunks.length; i++) {
      const vec = await ollamaEmbedText({
        baseUrl: config.ollamaBaseUrl,
        model: config.defaultEmbedModel,
        text: chunks[i],
        timeoutMs: 8000,
      });
      embeddings.push(vec ? JSON.stringify(vec) : null);
    }
  } else {
    for (let i = 0; i < chunks.length; i++) embeddings.push(null);
  }

  return prisma.$transaction(async (tx) => {
    const doc = await tx.document.create({
      data: {
        userId: params.userId,
        title: params.title.slice(0, 120),
        filename: params.filename.slice(0, 180),
        mimeType: params.mimeType,
        sizeBytes: params.sizeBytes,
        chunkCount: chunks.length,
        embedMode: usedOllamaEmbeddings ? "ollama" : "lexical",
        status: "READY",
      },
    });

    await tx.documentChunk.createMany({
      data: chunks.map((content, idx) => ({
        documentId: doc.id,
        userId: params.userId,
        chunkIndex: idx,
        content,
        embeddingJson: embeddings[idx],
      })),
    });

    return doc;
  });
}

export interface RagMatch {
  chunkId: string;
  documentId: string;
  title: string;
  filename: string;
  chunkIndex: number;
  content: string;
  score: number;
  matchMode: "hybrid" | "lexical";
}

export async function searchUserDocuments(
  userId: string,
  query: string,
  topK = 5
): Promise<RagMatch[]> {
  const chunks = await prisma.documentChunk.findMany({
    where: { userId },
    include: {
      document: {
        select: { title: true, filename: true, status: true },
      },
    },
    take: 500,
  });

  if (chunks.length === 0) return [];

  const hasEmbeddings = chunks.some((c) => Boolean(c.embeddingJson));
  let queryVec: number[] | null = null;

  if (hasEmbeddings) {
    const config = await getRuntimeConfig();
    queryVec = await ollamaEmbedText({
      baseUrl: config.ollamaBaseUrl,
      model: config.defaultEmbedModel,
      text: query,
      timeoutMs: 3000,
    });
  }

  const scored: RagMatch[] = [];
  for (const chunk of chunks) {
    const lex = computeLexicalScore(query, chunk.content);
    let score = lex;
    let matchMode: "hybrid" | "lexical" = "lexical";

    if (queryVec && chunk.embeddingJson) {
      try {
        const docVec = JSON.parse(chunk.embeddingJson) as number[];
        const cos = cosineSimilarity(queryVec, docVec);
        score = cos * 0.7 + lex * 0.3;
        matchMode = "hybrid";
      } catch {
        score = lex;
      }
    }

    if (score > 0.05) {
      scored.push({
        chunkId: chunk.id,
        documentId: chunk.documentId,
        title: chunk.document.title,
        filename: chunk.document.filename,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        score,
        matchMode,
      });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}
