import { z } from "zod";

/**
 * NEXORA-1 Phase 3 — Agent Engine Task Graph Planner
 *
 * Implements a bounded Plan -> Execute -> Verify -> Retry state model
 * with explicit human approval gates for destructive actions.
 */

export const AGENT_STEP_STATUSES = [
  "pending",
  "running",
  "verifying",
  "passed",
  "failed",
  "awaiting_approval",
] as const;

export type AgentStepStatus = (typeof AGENT_STEP_STATUSES)[number];

export const agentStepSchema = z.object({
  id: z.string().trim().min(1).max(64),
  title: z.string().trim().min(2).max(120),
  tool: z.enum([
    "web_search",
    "fetch_url",
    "rag_search",
    "workspace_read",
    "workspace_write",
    "verify",
  ]),
  requiresApproval: z.boolean().default(false),
  maxRetries: z.number().int().min(0).max(3).default(1),
});

export const agentPlanSchema = z.object({
  goal: z.string().trim().min(3).max(500),
  maxSteps: z.number().int().min(1).max(12).default(8),
  steps: z.array(agentStepSchema).min(1).max(12),
});

export type AgentStep = z.infer<typeof agentStepSchema>;
export type AgentPlan = z.infer<typeof agentPlanSchema>;

export interface AgentStepState extends AgentStep {
  status: AgentStepStatus;
  attempts: number;
  lastError?: string;
}

export function initializeAgentRun(plan: AgentPlan): AgentStepState[] {
  return plan.steps.slice(0, plan.maxSteps).map((step) => ({
    ...step,
    status: step.requiresApproval ? "awaiting_approval" : "pending",
    attempts: 0,
  }));
}

export function canRetryStep(step: AgentStepState): boolean {
  return step.status === "failed" && step.attempts < step.maxRetries + 1;
}
