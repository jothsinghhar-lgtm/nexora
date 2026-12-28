import fs from "node:fs";
import path from "node:path";
import * as ort from "onnxruntime-node";

interface TokenizerJson {
  model: {
    vocab: Record<string, number>;
    merges: Array<string | [string, string]>;
  };
}

let cachedVocab: {
  tokenToId: Record<string, number>;
  idToToken: string[];
  unkId: number;
} | null = null;

function loadVocab() {
  if (cachedVocab) return cachedVocab;
  const raw = fs.readFileSync(path.join(process.cwd(), "models", "nexora-1-nano", "tokenizer.json"), "utf8");
  const json = JSON.parse(raw) as TokenizerJson;
  const tokenToId = json.model.vocab;
  const idToToken: string[] = [];
  for (const [tok, id] of Object.entries(tokenToId)) {
    idToToken[id] = tok;
  }
  cachedVocab = {
    tokenToId,
    idToToken,
    unkId: tokenToId["<|unk|>"] ?? 3,
  };
  return cachedVocab;
}

// Official GPT-2 / HuggingFace ByteLevel byte-to-unicode inverse table.
const BYTE_DECODER: Map<string, number> = (() => {
  const bs: number[] = [];
  for (let i = 33; i <= 126; i++) bs.push(i);
  for (let i = 161; i <= 172; i++) bs.push(i);
  for (let i = 174; i <= 255; i++) bs.push(i);
  const cs = [...bs];
  let n = 0;
  for (let b = 0; b < 256; b++) {
    if (!bs.includes(b)) {
      bs.push(b);
      cs.push(256 + n);
      n += 1;
    }
  }
  const map = new Map<string, number>();
  for (let i = 0; i < bs.length; i++) {
    map.set(String.fromCharCode(cs[i]), bs[i]);
  }
  return map;
})();

const SPECIAL_TOKENS = new Set(["<|pad|>", "<|bos|>", "<|eos|>", "<|unk|>"]);

function decodeIds(ids: number[]): string {
  const { idToToken } = loadVocab();
  const bytes: number[] = [];
  for (const id of ids) {
    const tok = idToToken[id] ?? "";
    if (SPECIAL_TOKENS.has(tok)) continue;
    for (const ch of tok) {
      const b = BYTE_DECODER.get(ch);
      if (b !== undefined) {
        bytes.push(b);
      } else {
        for (const eb of Buffer.from(ch, "utf8")) bytes.push(eb);
      }
    }
  }
  return Buffer.from(bytes).toString("utf8");
}

function encodeSimple(text: string): number[] {
  const { tokenToId, unkId } = loadVocab();
  // Convert whitespace to ByteLevel symbols and greedily match longest vocab token.
  const prepared = text.replace(/ /g, "Ġ").replace(/\n/g, "Ċ").replace(/\t/g, "ĉ");
  const ids: number[] = [];
  let i = 0;
  while (i < prepared.length) {
    let matchedId = -1;
    let matchedLen = 0;
    const maxLen = Math.min(20, prepared.length - i);
    for (let len = maxLen; len >= 1; len--) {
      const slice = prepared.slice(i, i + len);
      const id = tokenToId[slice];
      if (id !== undefined) {
        matchedId = id;
        matchedLen = len;
        break;
      }
    }
    if (matchedId >= 0) {
      ids.push(matchedId);
      i += matchedLen;
    } else {
      ids.push(unkId);
      i += 1;
    }
  }
  return ids.length > 0 ? ids : [tokenToId["<|bos|>"] ?? 1];
}

const sessionCache = new Map<string, Promise<ort.InferenceSession>>();

function resolveModelName(modelId?: string): "nexora-1-nano" | "nexora-1-tiny" {
  return modelId === "nexora-1-tiny" ? "nexora-1-tiny" : "nexora-1-nano";
}

function getModelDir(modelId = "nexora-1-nano"): string {
  return path.join(process.cwd(), "models", resolveModelName(modelId));
}

async function getSession(modelId = "nexora-1-nano"): Promise<ort.InferenceSession> {
  const key = resolveModelName(modelId);
  let pending = sessionCache.get(key);
  if (!pending) {
    const modelPath = path.join(getModelDir(key), `${key}.onnx`);
    pending = ort.InferenceSession.create(modelPath, {
      executionProviders: ["cpu"],
      intraOpNumThreads: 2,
    });
    sessionCache.set(key, pending);
  }
  return pending;
}

export async function generateNexora1Nano(
  prompt: string,
  maxNewTokens = 40,
  options?: { temperature?: number; topK?: number; repetitionPenalty?: number; modelId?: string }
): Promise<string> {
  const modelName = resolveModelName(options?.modelId);
  const isTiny = modelName === "nexora-1-tiny";
  const temperature = options?.temperature ?? (isTiny ? 0.75 : 0.2);
  const topK = options?.topK ?? (isTiny ? 30 : 10);
  const repetitionPenalty = options?.repetitionPenalty ?? (isTiny ? 1.25 : 1.05);

  const session = await getSession(modelName);
  const formatted = isTiny ? prompt.trim() : `User: ${prompt.trim().toLowerCase()}\nAssistant:`;
  const seqIds = encodeSimple(formatted).slice(-64);
  const generated: number[] = [];

  for (let step = 0; step < Math.min(maxNewTokens, 48); step++) {
    const input = seqIds.slice(-64);
    const tensor = new ort.Tensor(
      "int64",
      BigInt64Array.from(input.map((n) => BigInt(n))),
      [1, input.length]
    );
    const results = await session.run({ input_ids: tensor });
    const logits = results.logits;
    const data = logits.data as Float32Array;
    const vocabSize = logits.dims[2];
    const offset = (input.length - 1) * vocabSize;

    // Copy logits and apply repetition penalty to recently generated tokens.
    const scores = new Float32Array(vocabSize);
    for (let v = 0; v < vocabSize; v++) {
      scores[v] = data[offset + v];
    }
    const recent = new Set(seqIds.slice(-32));
    for (const tid of recent) {
      if (tid >= 0 && tid < vocabSize) {
        scores[tid] = scores[tid] > 0 ? scores[tid] / repetitionPenalty : scores[tid] * repetitionPenalty;
      }
    }

    // Select top-K candidate tokens.
    const candidates: Array<{ id: number; score: number }> = [];
    for (let v = 0; v < vocabSize; v++) {
      candidates.push({ id: v, score: scores[v] });
    }
    candidates.sort((a, b) => b.score - a.score);
    const top = candidates.slice(0, Math.max(1, Math.min(topK, vocabSize)));

    let chosenId = top[0].id;
    if (temperature > 0) {
      const maxScore = top[0].score;
      let sum = 0;
      const probs = top.map((c) => {
        const p = Math.exp((c.score - maxScore) / temperature);
        sum += p;
        return p;
      });
      let r = Math.random() * sum;
      for (let i = 0; i < top.length; i++) {
        r -= probs[i];
        if (r <= 0) {
          chosenId = top[i].id;
          break;
        }
      }
    }

    generated.push(chosenId);
    seqIds.push(chosenId);

    const partial = decodeIds(generated);
    if (partial.includes("\nUser:") || partial.includes("\n\n")) {
      return partial.split(/\nUser:|\n\n/)[0].trim();
    }
  }

  return decodeIds(generated).trim() || "Hello! I am NEXORA-1 Nano.";
}
