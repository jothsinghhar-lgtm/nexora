import { z } from "zod";

/**
 * NEXORA-1 Plugin Ecosystem SDK — Permission & Manifest Schema
 *
 * Security model:
 * - Default deny-all: plugins only receive permissions explicitly declared and approved.
 * - No arbitrary host shell execution permission exists.
 */

export const PLUGIN_PERMISSIONS = [
  "read:chat",
  "read:docs",
  "net:fetch",
  "workspace:write",
] as const;

export type PluginPermission = (typeof PLUGIN_PERMISSIONS)[number];

export const PERMISSION_DESCRIPTIONS: Record<PluginPermission, string> = {
  "read:chat": "Read the active conversation messages when invoked.",
  "read:docs": "Search documents uploaded to the user's Knowledge Base.",
  "net:fetch": "Make outbound HTTPS requests to the plugin's declared endpoint.",
  "workspace:write": "Create or update files inside the sandboxed App Builder workspace.",
};

export const pluginManifestSchema = z.object({
  id: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .regex(/^[a-z0-9-]+$/, "Plugin ID must be lowercase letters, numbers, and hyphens."),
  name: z.string().trim().min(2).max(80),
  version: z
    .string()
    .trim()
    .regex(/^\d+\.\d+\.\d+$/, "Version must follow semver (e.g. 1.0.0)."),
  description: z.string().trim().min(4).max(240),
  origin: z.enum(["nexora", "third_party"]).default("third_party"),
  endpoint: z
    .string()
    .trim()
    .refine(
      (val) =>
        val.startsWith("https://") ||
        val.startsWith("http://localhost:") ||
        val.startsWith("nexora://builtin/"),
      "Endpoint must use https://, http://localhost:, or nexora://builtin/."
    ),
  permissions: z.array(z.enum(PLUGIN_PERMISSIONS)).default([]),
});

export type NexoraPluginManifest = z.infer<typeof pluginManifestSchema>;

export interface InstalledPlugin extends NexoraPluginManifest {
  enabled: boolean;
  approvedPermissions: PluginPermission[];
  installedAt: string;
}

/**
 * Default deny-all permission check.
 * A plugin can only use a permission if it is enabled AND the user explicitly approved it.
 */
export function hasPluginPermission(
  plugin: InstalledPlugin,
  permission: PluginPermission
): boolean {
  if (!plugin.enabled) return false;
  return (
    plugin.permissions.includes(permission) &&
    plugin.approvedPermissions.includes(permission)
  );
}

export function validatePluginManifest(input: unknown):
  | { ok: true; manifest: NexoraPluginManifest }
  | { ok: false; error: string; fields: Record<string, string[] | undefined> } {
  const parsed = pluginManifestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Invalid plugin manifest.",
      fields: parsed.error.flatten().fieldErrors,
    };
  }
  return { ok: true, manifest: parsed.data };
}

export const BUILTIN_PLUGINS: NexoraPluginManifest[] = [
  {
    id: "nexora-web-search",
    name: "Web Search",
    version: "1.0.0",
    description: "Real-time grounded web search through the NEXORA Cloud backend.",
    origin: "nexora",
    endpoint: "nexora://builtin/web-search",
    permissions: ["net:fetch"],
  },
  {
    id: "nexora-rag-docs",
    name: "Knowledge Base RAG",
    version: "1.0.0",
    description: "Search and cite documents uploaded to your NEXORA workspace.",
    origin: "nexora",
    endpoint: "nexora://builtin/rag",
    permissions: ["read:docs"],
  },
];
