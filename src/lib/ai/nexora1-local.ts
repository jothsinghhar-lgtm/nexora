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

// ByteLevel decoding map used by HuggingFace tokenizers ByteLevel pre-tokenizer.
function decodeByteLevelToken(tok: string): string {
  if (tok === "<|pad|>" || tok === "<|bos|>" || tok === "<|eos|>" || tok === "<|unk|>") {
    return "";
  }
  return tok.replace(/Ġ/g, " ").replace(/Ċ/g, "\n").replace(/ĉ/g, "\t");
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

function decodeIds(ids: number[]): string {
  const { idToToken } = loadVocab();
  return ids.map((id) => decodeByteLevelToken(idToToken[id] ?? "")).join("");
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
