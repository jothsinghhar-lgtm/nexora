import { z } from "zod";
import { ASPECT_RATIOS, CONVERSATION_MODES, USER_ROLES } from "./constants";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(160),
  password: z.string().min(1, "Password is required.").max(128),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.string().trim().email("Enter a valid email address.").max(160),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128)
    .regex(/[A-Za-z]/, "Password must include at least one letter.")
    .regex(/[0-9]/, "Password must include at least one number."),
});

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  mode: z.enum(CONVERSATION_MODES).default("CHAT"),
  model: z.string().trim().min(1).max(80).optional(),
  systemPrompt: z.string().max(4000).optional(),
});

export const sendMessageSchema = z.object({
  content: z.string().trim().min(1, "Message cannot be empty.").max(16000),
  mode: z.enum(CONVERSATION_MODES).optional(),
  model: z.string().trim().min(1).max(80).optional(),
  useDemoFallback: z.boolean().optional(),
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, "Project name must be at least 2 characters.").max(80),
  description: z.string().max(500).optional().default(""),
  template: z.enum(["blank", "landing", "dashboard", "todo"]).optional().default("landing"),
});

export const saveProjectFileSchema = z.object({
  path: z.string().trim().min(1).max(180),
  content: z.string().max(250_000),
});

export const generateCodeSchema = z.object({
  prompt: z.string().trim().min(3, "Describe what you want to build or change.").max(6000),
  model: z.string().trim().max(80).optional(),
});

export const ragQuerySchema = z.object({
  query: z.string().trim().min(1, "Enter a search query.").max(1000),
  topK: z.number().int().min(1).max(15).optional().default(5),
});

export const createVideoSchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters.").max(120),
  prompt: z.string().max(4000).optional().default(""),
  aspectRatio: z.enum(ASPECT_RATIOS).optional().default("16:9"),
  voiceEnabled: z.boolean().optional().default(true),
  autoStoryboard: z.boolean().optional().default(true),
});

export const videoSceneInputSchema = z.object({
  id: z.string().optional(),
  orderIndex: z.number().int().min(0).max(50),
  title: z.string().trim().min(1, "Scene title required.").max(120),
  narration: z.string().max(1000).default(""),
  caption: z.string().max(240).default(""),
  durationSec: z.number().min(2).max(20).default(4),
  bgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#0b1220"),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#06b6d4"),
  imagePath: z.string().nullable().optional(),
});

export const updateVideoSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  prompt: z.string().max(4000).optional(),
  aspectRatio: z.enum(ASPECT_RATIOS).optional(),
  voiceEnabled: z.boolean().optional(),
  scenes: z.array(videoSceneInputSchema).min(1).max(20).optional(),
});

export const runAgentSchema = z.object({
  goal: z.string().trim().min(5, "Describe a goal for the agent.").max(4000),
  projectId: z.string().trim().optional().nullable(),
  model: z.string().trim().max(80).optional(),
  maxSteps: z.number().int().min(1).max(6).optional().default(4),
});

export const updateSettingsSchema = z.object({
  ollamaBaseUrl: z.string().trim().url().max(240).optional(),
  searxngBaseUrl: z.string().trim().url().max(240).optional(),
  defaultChatModel: z.string().trim().min(1).max(80).optional(),
  defaultCodeModel: z.string().trim().min(1).max(80).optional(),
  defaultEmbedModel: z.string().trim().min(1).max(80).optional(),
  allowRegistration: z.boolean().optional(),
  demoFallbackEnabled: z.boolean().optional(),
});

export const adminUpdateUserSchema = z.object({
  role: z.enum(USER_ROLES).optional(),
  active: z.boolean().optional(),
});
