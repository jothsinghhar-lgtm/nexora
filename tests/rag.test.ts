import test from "node:test";
import assert from "node:assert/strict";
import { chunkText, computeLexicalScore } from "../src/lib/ai/rag";

test("chunkText splits long documents with overlap and handles empty text", () => {
  assert.deepEqual(chunkText("   "), []);
  const short = "Single short paragraph.";
  assert.deepEqual(chunkText(short), [short]);

  const long = Array.from(
    { length: 40 },
    (_, i) => `Paragraph ${i}: Nexora stores embeddings and lexical chunks safely inside SQLite.`
  ).join("\n\n");
  const chunks = chunkText(long, 350, 60);
  assert.ok(chunks.length >= 4, `Expected >=4 chunks, got ${chunks.length}`);
  assert.ok(chunks.every((c) => c.length <= 360));
});

test("computeLexicalScore ranks relevant documents above unrelated text", () => {
  const relevant = "FFmpeg renders H.264 MP4 video scenes with espeak-ng voiceover narration.";
  const unrelated = "Bananas and apples are commonly blended into morning breakfast smoothies.";
  const s1 = computeLexicalScore("FFmpeg MP4 narration", relevant);
  const s2 = computeLexicalScore("FFmpeg MP4 narration", unrelated);
  assert.ok(s1 > 0.5, `Expected high relevance score, got ${s1}`);
  assert.equal(s2, 0);
});
