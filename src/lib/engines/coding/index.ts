import { z } from "zod";

/**
 * NEXORA-1 Phase 3 — Coding Engine Contracts
 *
 * Provides structured multi-file project planning, safe diff patching,
 * and verification step definitions without executing arbitrary host shell commands.
 */

export const codingFileActionSchema = z.object({
  path: z
    .string()
    .trim()
    .min(1)
    .max(240)
    .refine(
      (p) => !p.includes("..") && !p.startsWith("/"),
      "File paths must be relative to the workspace root."
    ),
  action: z.enum(["create", "update", "delete"]),
  language: z.string().trim().max(32).default("text"),
  summary: z.string().trim().min(2).max(200),
});

export const codingPlanSchema = z.object({
  goal: z.string().trim().min(3).max(500),
  stack: z.enum(["nextjs", "html-css-js", "flutter", "python", "node"]),
  files: z.array(codingFileActionSchema).min(1).max(30),
  verificationSteps: z
    .array(z.enum(["typecheck", "lint", "test", "build"]))
    .default(["typecheck", "build"]),
});

export type CodingFileAction = z.infer<typeof codingFileActionSchema>;
export type CodingPlan = z.infer<typeof codingPlanSchema>;

export interface VerificationResult {
  step: "typecheck" | "lint" | "test" | "build";
  passed: boolean;
  output: string;
  durationMs: number;
}

export function validateCodingPlan(input: unknown):
  | { ok: true; plan: CodingPlan }
  | { ok: false; error: string } {
  const parsed = codingPlanSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message || "Invalid coding plan.",
    };
  }
  return { ok: true, plan: parsed.data };
}
