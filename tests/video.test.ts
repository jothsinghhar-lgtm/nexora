import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { checkBinary, renderVideoProject } from "../src/lib/video/renderer";
import { resolveSafeStoragePath } from "../src/lib/safe-path";

test("FFmpeg + espeak-ng renders a valid MP4 with special characters in text", async () => {
  const ffmpeg = await checkBinary("ffmpeg", ["-version"]);
  assert.equal(ffmpeg.available, true, "FFmpeg should be installed for video verification");

  const result = await renderVideoProject({
    projectId: "unit-test-vid",
    aspectRatio: "16:9",
    voiceEnabled: true,
    scenes: [
      {
        orderIndex: 0,
        title: "Nexora: 'Private' AI Studio",
        narration: "Testing Nexora local video rendering with speech synthesis.",
        caption: "Zero shell injection; safe textfile drawtext!",
        durationSec: 2.5,
        bgColor: "#0a101d",
        accentColor: "#06b6d4",
      },
      {
        orderIndex: 1,
        title: "Scene Two — Ready",
        narration: "Everything renders cleanly on local hardware.",
        caption: "1280x720 H.264 + AAC output",
        durationSec: 2.0,
        bgColor: "#0f172a",
        accentColor: "#22d3ee",
      },
    ],
  });

  assert.ok(result.filename.endsWith(".mp4"));
  assert.ok(result.sizeBytes > 10_000, `MP4 too small: ${result.sizeBytes}`);
  assert.ok(result.durationSec >= 3.5, `Duration unexpectedly short: ${result.durationSec}`);

  const fullPath = resolveSafeStoragePath("videos", result.filename);
  assert.equal(fs.existsSync(fullPath), true);
  fs.unlinkSync(fullPath);
});
