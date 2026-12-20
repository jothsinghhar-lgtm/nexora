import path from "node:path";
import fs from "node:fs";

const FORBIDDEN_SEGMENTS = new Set(["", ".", "..", ".git", "node_modules"]);

/**
 * Normalizes a virtual project file path (e.g., for App Builder files)
 * and rejects traversal attempts, absolute paths, null bytes, and hidden system dirs.
 */
export function normalizeProjectPath(rawPath: string): string {
  const cleaned = rawPath.replaceAll("\\", "/").trim();
  if (!cleaned || cleaned.includes("\0") || cleaned.startsWith("/")) {
    throw new Error("Invalid file path.");
  }
  const parts = cleaned.split("/");
  if (parts.length > 8) {
    throw new Error("File path nesting is too deep.");
  }
  for (const part of parts) {
    if (FORBIDDEN_SEGMENTS.has(part) || !/^[a-zA-Z0-9._-]+$/.test(part)) {
      throw new Error(`Invalid path segment: "${part}".`);
    }
  }
  return parts.join("/");
}

export function inferLanguageFromPath(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".html":
    case ".htm":
      return "html";
    case ".css":
      return "css";
    case ".js":
    case ".mjs":
      return "javascript";
    case ".ts":
      return "typescript";
    case ".json":
      return "json";
    case ".md":
      return "markdown";
    case ".svg":
      return "xml";
    default:
      return "text";
  }
}

export function getDataRoot(): string {
  const configured = process.env.NEXORA_DATA_DIR || "./.nexora-data";
  const resolved = path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured);
  fs.mkdirSync(resolved, { recursive: true });
  return resolved;
}

export function getSubDataDir(subdir: string): string {
  if (!/^[a-z0-9_-]+$/i.test(subdir)) {
    throw new Error("Invalid data directory name.");
  }
  const root = getDataRoot();
  const target = path.resolve(/*turbopackIgnore: true*/ root, subdir);
  if (!target.startsWith(root + path.sep)) {
    throw new Error("Path escapes data root.");
  }
  fs.mkdirSync(target, { recursive: true });
  return target;
}

export function resolveSafeStoragePath(subdir: string, filename: string): string {
  if (!/^[a-zA-Z0-9._-]+$/.test(filename) || filename.includes("..")) {
    throw new Error("Invalid storage filename.");
  }
  const dir = getSubDataDir(subdir);
  const resolved = path.resolve(/*turbopackIgnore: true*/ dir, filename);
  if (!resolved.startsWith(dir + path.sep)) {
    throw new Error("Storage path escapes target directory.");
  }
  return resolved;
}
