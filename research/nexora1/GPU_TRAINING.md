# Training NEXORA-1 Mini & Small on a Free GPU (Colab / Kaggle)

This VM has **4 CPU cores, 15 GiB RAM, and no GPU**, which is enough for `nano` (4.2M) and `tiny` (11.0M), but too small for `mini` (100.7M) or `small` (~1B).

Use a free **Google Colab** or **Kaggle** T4 (16 GB VRAM) GPU to train `mini` or `small` using the existing pipeline in `research/nexora1/`.

## 1. Setup (Colab / Kaggle cell)

```bash
git clone https://github.com/jothsinghhar-lgtm/nexora.git
cd nexora/research/nexora1
pip install torch "tokenizers>=0.19,<1.0" onnx onnxruntime onnxscript
```

Verify GPU:

```bash
python -c "import torch; print(torch.cuda.is_available(), torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU')"
```

## 2. Recommended Settings for a Free T4 (16 GB VRAM)

| Model | Params | Batch Size | Seq Len | Precision | Notes |
|---|---:|---:|---:|---|---|
| `nexora-1-mini` | ~100.7M | 8–16 | 512 | `fp16` | Fits comfortably on a 16 GB T4 |
| `nexora-1-small` | ~1B | 1–2 (with grad accum) | 512 | `fp16` + grad checkpointing | Tight on 16 GB VRAM; better on 24 GB+ (L4/A10G) |

## 3. Running Training

```bash
# Train NEXORA-1 Mini from scratch on your prepared dataset
python train.py --preset mini --data data/train_v2.txt --val data/val_v2.txt --out runs/mini_gpu_1
```

Once finished, evaluate and export:

```bash
python eval.py --checkpoint runs/mini_gpu_1/checkpoint_best.pt --tokenizer artifacts/tokenizer.json
python export_onnx.py --checkpoint runs/mini_gpu_1/checkpoint_best.pt --out artifacts/nexora-1-mini.onnx
```

## 4. Safeguards
- Always save checkpoints to Google Drive (`/content/drive/MyDrive/nexora_runs/`) so Colab disconnects don't lose progress.
- Never commit `.pt` checkpoints, `.venv/`, or datasets to git.
