# NEXORA-1 Foundation Model Research (`research/nexora1`)

Isolated Python/PyTorch research module for training **NEXORA-1** models from **randomly initialized weights**. This directory is excluded from Cloud Run production deploys via `.gcloudignore`.

> **Transparency Rule:** Third-party models routed via OpenRouter/Ollama are tagged with `origin: "third_party"` in `src/lib/ai/nexora-cloud.ts` and are never represented as NEXORA's own models.

## Quick Start

```bash
cd research/nexora1
pip install -r requirements.txt

# 1. Train custom BPE tokenizer on your clean, licensed text corpus
python tokenizer.py --inputs path/to/corpus.txt --output artifacts/tokenizer.json --vocab-size 32768

# 2. Train NEXORA-1-Tiny (~30M params) from scratch
python train.py --preset tiny --data path/to/corpus.txt --tokenizer artifacts/tokenizer.json --steps 200
```

## Presets (`config.py`)
- `tiny`: ~30M params (pipeline verification on CPU / small GPU)
- `mini`: ~150M params (single 24 GB GPU research & SFT)
- `small`: ~1B params (multi-GPU / cloud GPU milestone)
