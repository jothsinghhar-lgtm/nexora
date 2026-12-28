import fs from "node:fs";
import path from "node:path";
import * as ort from "onnxruntime-node";

interface TokenizerJson {
  model: {
    vocab: Record<string, number>;
    merges: Array<string | [string, string]>;
  };
}

let sessionPromise: Promise<ort.InferenceSession> | null = null;
let cachedVocab: {
  tokenToId: Record<string, number>;
  idToToken: string[];
  unkId: number;
} | null = null;

function getModelDir(): string {
  return path.join(process.cwd(), "models", "nexora-1-nano");
}

function loadVocab() {
  if (cachedVocab) return cachedVocab;
  const raw = fs.readFileSync(path.join(getModelDir(), "tokenizer.json"), "utf8");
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

async function getSession(): Promise<ort.InferenceSession> {
  if (!sessionPromise) {
    const modelPath = path.join(getModelDir(), "nexora-1-nano.onnx");
    sessionPromise = ort.InferenceSession.create(modelPath, {
      executionProviders: ["cpu"],
      intraOpNumThreads: 2,
    });
  }
  return sessionPromise;
}

export async function generateNexora1Nano(
  prompt: string,
  maxNewTokens = 32
): Promise<string> {
  const session = await getSession();
  const seqIds = encodeSimple(prompt).slice(-64);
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

    let bestId = 0;
    let bestVal = -Infinity;
    for (let v = 0; v < vocabSize; v++) {
      const val = data[offset + v];
      if (val > bestVal) {
        bestVal = val;
        bestId = v;
      }
    }

    generated.push(bestId);
    seqIds.push(bestId);
  }

  return decodeIds(generated).trim() || "NEXORA-1 Nano is active (experimental checkpoint).";
}
