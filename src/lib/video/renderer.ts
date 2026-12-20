import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { promisify } from "node:util";
import { getSubDataDir, resolveSafeStoragePath } from "../safe-path";

const execFileAsync = promisify(execFile);

export interface BinaryStatus {
  available: boolean;
  version?: string;
  error?: string;
}

export async function checkBinary(bin: string, args: string[]): Promise<BinaryStatus> {
  try {
    const { stdout, stderr } = await execFileAsync(bin, args, { timeout: 5000 });
    const line = (stdout || stderr || "").split("\n")[0]?.trim() || "installed";
    return { available: true, version: line };
  } catch (err) {
    return {
      available: false,
      error: err instanceof Error ? err.message : `${bin} not available`,
    };
  }
}

export function getVideoDimensions(aspectRatio: string): { width: number; height: number } {
  switch (aspectRatio) {
    case "9:16":
      return { width: 720, height: 1280 };
    case "1:1":
      return { width: 720, height: 720 };
    case "16:9":
    default:
      return { width: 1280, height: 720 };
  }
}

function findFontFile(): string | null {
  const candidates = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(/*turbopackIgnore: true*/ candidate)) return candidate;
  }
  return null;
}

function findRegularFontFile(): string | null {
  const candidates = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(/*turbopackIgnore: true*/ candidate)) return candidate;
  }
  return null;
}

function escapeFilterPath(filePath: string): string {
  return filePath.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
}

function wrapLines(text: string, maxChars: number, maxLines: number): string {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.join("\n").slice(0, maxChars * maxLines + maxLines);
}

function hexToFfmpegColor(hex: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? `0x${hex.slice(1)}` : `0x${fallback.slice(1)}`;
}

async function probeDurationSec(filePath: string): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync(
      "ffprobe",
      [
        "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        filePath,
      ],
      { timeout: 10_000 }
    );
    const parsed = Number.parseFloat(stdout.trim());
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export interface RenderSceneInput {
  orderIndex: number;
  title: string;
  narration: string;
  caption: string;
  durationSec: number;
  bgColor: string;
  accentColor: string;
  imagePath?: string | null;
}

export interface RenderResult {
  filename: string;
  sizeBytes: number;
  durationSec: number;
  usedTts: boolean;
}

export async function renderVideoProject(params: {
  projectId: string;
  aspectRatio: string;
  voiceEnabled: boolean;
  scenes: RenderSceneInput[];
}): Promise<RenderResult> {
  const ffmpegStatus = await checkBinary("ffmpeg", ["-version"]);
  if (!ffmpegStatus.available) {
    throw new Error("FFmpeg is not installed on this server.");
  }

  const espeakStatus = params.voiceEnabled
    ? await checkBinary("espeak-ng", ["--version"])
    : { available: false };
  const canUseTts = params.voiceEnabled && espeakStatus.available;

  const { width, height } = getVideoDimensions(params.aspectRatio);
  const boldFont = findFontFile();
  const regularFont = findRegularFontFile();
  const workDir = getSubDataDir("tmp_render");
  const outDir = getSubDataDir("videos");
  const jobId = crypto.randomUUID();
  const jobDir = path.join(workDir, jobId);
  fs.mkdirSync(jobDir, { recursive: true });

  const sortedScenes = [...params.scenes].sort((a, b) => a.orderIndex - b.orderIndex);
  if (sortedScenes.length === 0) {
    throw new Error("Add at least one scene before rendering.");
  }

  const segmentPaths: string[] = [];
  let usedTts = false;

  try {
    for (let i = 0; i < sortedScenes.length; i++) {
      const scene = sortedScenes[i];
      const baseDur = Math.max(2, Math.min(20, Number(scene.durationSec) || 4));
      const wavPath = path.join(jobDir, `scene_${i}.wav`);
      let sceneDur = baseDur;
      let hasVoiceAudio = false;

      if (canUseTts && scene.narration.trim().length > 0) {
        try {
          await execFileAsync(
            "espeak-ng",
            ["-s", "155", "-w", wavPath, scene.narration.trim().slice(0, 600)],
            { timeout: 15_000 }
          );
          if (fs.existsSync(wavPath) && fs.statSync(wavPath).size > 100) {
            hasVoiceAudio = true;
            usedTts = true;
            const ttsDur = await probeDurationSec(wavPath);
            if (ttsDur && ttsDur + 0.6 > sceneDur) {
              sceneDur = Math.min(25, ttsDur + 0.6);
            }
          }
        } catch {
          hasVoiceAudio = false;
        }
      }

      const titleFile = path.join(jobDir, `title_${i}.txt`);
      const captionFile = path.join(jobDir, `caption_${i}.txt`);
      const stepFile = path.join(jobDir, `step_${i}.txt`);

      const charsPerLine = width < 800 ? 22 : 34;
      fs.writeFileSync(titleFile, wrapLines(scene.title || "Untitled Scene", charsPerLine, 3), "utf8");
      const captionText = scene.caption.trim() || scene.narration.trim().slice(0, 140);
      fs.writeFileSync(captionFile, wrapLines(captionText, width < 800 ? 30 : 54, 3), "utf8");
      fs.writeFileSync(stepFile, `NEXORA  ·  SCENE ${i + 1} / ${sortedScenes.length}`, "utf8");

      const bgColor = hexToFfmpegColor(scene.bgColor, "#0b1220");
      const accentColor = hexToFfmpegColor(scene.accentColor, "#06b6d4");
      const durStr = sceneDur.toFixed(2);
      const fadeOutStart = Math.max(0.2, sceneDur - 0.45).toFixed(2);

      const safeImagePath =
        scene.imagePath && /^[a-zA-Z0-9._-]+$/.test(scene.imagePath)
          ? resolveSafeStoragePath("scene_images", scene.imagePath)
          : null;
      const hasImage = Boolean(safeImagePath && fs.existsSync(safeImagePath));

      const filters: string[] = [];
      if (hasImage) {
        filters.push(
          `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`
        );
        // Dark translucent scrim so overlaid typography stays crisp.
        filters.push(`drawbox=x=0:y=0:w=iw:h=ih:color=0x050912@0.58:t=fill`);
      }

      // Accent top bar and subtle bottom progress rule
      const progressW = Math.round((width * (i + 1)) / sortedScenes.length);
      filters.push(`drawbox=x=0:y=0:w=${width}:h=6:color=${accentColor}@0.95:t=fill`);
      filters.push(`drawbox=x=0:y=${height - 6}:w=${progressW}:h=6:color=${accentColor}@0.9:t=fill`);

      // Subtle glass card framing
      const padX = Math.round(width * 0.08);
      const cardY = Math.round(height * 0.16);
      const cardH = Math.round(height * 0.68);
      filters.push(
        `drawbox=x=${padX}:y=${cardY}:w=${width - padX * 2}:h=${cardH}:color=0x0f172a@0.42:t=fill`
      );
      filters.push(
        `drawbox=x=${padX}:y=${cardY}:w=${width - padX * 2}:h=${cardH}:color=${accentColor}@0.28:t=2`
      );

      if (regularFont) {
        const fontEsc = escapeFilterPath(regularFont);
        const stepSize = Math.max(16, Math.round(width * 0.017));
        filters.push(
          `drawtext=fontfile='${fontEsc}':textfile='${escapeFilterPath(stepFile)}':fontcolor=${accentColor}:fontsize=${stepSize}:x=${padX + 36}:y=${cardY + 34}`
        );
      }

      if (boldFont) {
        const fontEsc = escapeFilterPath(boldFont);
        const titleSize = Math.max(30, Math.round(width * 0.045));
        filters.push(
          `drawtext=fontfile='${fontEsc}':textfile='${escapeFilterPath(titleFile)}':fontcolor=0xf8fafc:fontsize=${titleSize}:line_spacing=12:x=${padX + 36}:y=${cardY + Math.round(cardH * 0.28)}`
        );
      }

      if (regularFont && captionText.length > 0) {
        const fontEsc = escapeFilterPath(regularFont);
        const capSize = Math.max(18, Math.round(width * 0.022));
        filters.push(
          `drawtext=fontfile='${fontEsc}':textfile='${escapeFilterPath(captionFile)}':fontcolor=0xcbd5e1:fontsize=${capSize}:line_spacing=10:x=${padX + 36}:y=${cardY + Math.round(cardH * 0.66)}`
        );
      }

      filters.push(`fade=t=in:st=0:d=0.35`);
      filters.push(`fade=t=out:st=${fadeOutStart}:d=0.4`);
      filters.push("format=yuv420p");

      const segPath = path.join(jobDir, `segment_${i}.mp4`);
      const args: string[] = ["-y"];

      if (hasImage && safeImagePath) {
        args.push("-loop", "1", "-t", durStr, "-i", safeImagePath);
      } else {
        args.push("-f", "lavfi", "-i", `color=c=${bgColor}:s=${width}x${height}:r=24:d=${durStr}`);
      }

      if (hasVoiceAudio) {
        args.push("-i", wavPath);
      } else {
        args.push("-f", "lavfi", "-t", durStr, "-i", "anullsrc=channel_layout=stereo:sample_rate=44100");
      }

      args.push(
        "-vf", filters.join(","),
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-crf", "24",
        "-r", "24",
        "-c:a", "aac",
        "-b:a", "128k",
        "-ar", "44100",
        "-ac", "2",
        "-shortest",
        "-t", durStr,
        segPath
      );

      await execFileAsync("ffmpeg", args, { timeout: 60_000, maxBuffer: 8 * 1024 * 1024 });
      segmentPaths.push(segPath);
    }

    const concatList = path.join(jobDir, "concat.txt");
    fs.writeFileSync(
      concatList,
      segmentPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join("\n"),
      "utf8"
    );

    const outFilename = `${params.projectId.replace(/[^a-zA-Z0-9_-]/g, "")}_${Date.now()}.mp4`;
    const finalPath = path.join(outDir, outFilename);

    await execFileAsync(
      "ffmpeg",
      [
        "-y",
        "-f", "concat",
        "-safe", "0",
        "-i", concatList,
        "-c:v", "copy",
        "-c:a", "aac",
        "-b:a", "128k",
        "-movflags", "+faststart",
        finalPath,
      ],
      { timeout: 60_000, maxBuffer: 8 * 1024 * 1024 }
    );

    const stats = fs.statSync(finalPath);
    const totalDuration = (await probeDurationSec(finalPath)) ?? sortedScenes.reduce((s, sc) => s + sc.durationSec, 0);

    return {
      filename: outFilename,
      sizeBytes: stats.size,
      durationSec: Number(totalDuration.toFixed(2)),
      usedTts,
    };
  } finally {
    fs.rmSync(jobDir, { recursive: true, force: true });
  }
}
