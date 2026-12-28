import { z } from "zod";

/**
 * NEXORA-1 Creative Engine (Image, Video, Audio)
 *
 * Keeps third-party generation integrations clearly labeled until
 * proprietary NEXORA media models exist.
 */

export const VIDEO_STYLES = [
  "cinematic",
  "anime",
  "animation",
  "social",
] as const;

export const IMAGE_STYLES = [
  "graphic-design",
  "poster",
  "thumbnail",
  "anime",
  "concept-art",
] as const;

export const AUDIO_TASKS = [
  "tts",
  "asr",
  "audio-edit",
] as const;

export type VideoStyle = (typeof VIDEO_STYLES)[number];
export type ImageStyle = (typeof IMAGE_STYLES)[number];
export type AudioTask = (typeof AUDIO_TASKS)[number];

export interface CreativeAdapterDescriptor {
  id: string;
  label: string;
  modality: "image" | "video" | "audio";
  origin: "nexora" | "third_party";
  status: "available" | "planned" | "local_only";
  description: string;
}

export const creativeJobSchema = z.object({
  modality: z.enum(["image", "video", "audio"]),
  style: z.string().trim().min(2).max(40),
  prompt: z.string().trim().min(3).max(1000),
  aspectRatio: z.enum(["16:9", "9:16", "1:1"]).optional().default("16:9"),
  durationSeconds: z.number().int().min(1).max(120).optional(),
});

export type CreativeJobRequest = z.infer<typeof creativeJobSchema>;

export const CREATIVE_ADAPTERS: CreativeAdapterDescriptor[] = [
  {
    id: "nexora-ffmpeg-video",
    label: "NEXORA Storyboard + FFmpeg Renderer",
    modality: "video",
    origin: "nexora",
    status: "local_only",
    description: "Renders storyboards, uploaded scene images, captions, and MP4 output locally.",
  },
  {
    id: "nexora-espeak-tts",
    label: "Local Speech Synthesis (espeak-ng)",
    modality: "audio",
    origin: "third_party",
    status: "local_only",
    description: "Offline text-to-speech voiceover generation for self-hosted video studio.",
  },
  {
    id: "nexora-image-gen-adapter",
    label: "Image Generation Adapter",
    modality: "image",
    origin: "third_party",
    status: "planned",
    description: "Provider-agnostic adapter for posters, thumbnails, anime artwork, and editing.",
  },
  {
    id: "nexora-video-gen-adapter",
    label: "Generative Video Adapter",
    modality: "video",
    origin: "third_party",
    status: "planned",
    description: "Extensible adapter for cinematic, anime, animation, and social-media video models.",
  },
  {
    id: "nexora-asr-adapter",
    label: "Speech Recognition Adapter",
    modality: "audio",
    origin: "third_party",
    status: "planned",
    description: "Placeholder adapter for future offline/cloud speech-to-text integration.",
  },
];
