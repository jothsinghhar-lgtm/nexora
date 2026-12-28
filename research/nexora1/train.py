"""Minimal PyTorch training loop for NEXORA-1 from randomly initialized weights."""

from __future__ import annotations

import argparse
import math
from pathlib import Path
import torch
from tokenizers import Tokenizer

from config import PRESETS
from model import Nexora1Model


def get_lr(step: int, max_steps: int, base_lr: float, warmup_steps: int) -> float:
    if step < warmup_steps:
        return base_lr * (step + 1) / max(1, warmup_steps)
    progress = (step - warmup_steps) / max(1, max_steps - warmup_steps)
    return base_lr * 0.5 * (1.0 + math.cos(math.pi * min(1.0, progress)))


def main() -> None:
    parser = argparse.ArgumentParser(description="Train NEXORA-1 from scratch")
    parser.add_argument("--preset", choices=list(PRESETS.keys()), default="tiny")
    parser.add_argument("--data", required=True, help="Path to plain-text training corpus")
    parser.add_argument("--tokenizer", default="artifacts/tokenizer.json")
    parser.add_argument("--out-dir", default="artifacts/checkpoints")
    parser.add_argument("--steps", type=int, default=200)
    parser.add_argument("--batch-size", type=int, default=4)
    parser.add_argument("--lr", type=float, default=3e-4)
    args = parser.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    cfg = PRESETS[args.preset]
    tok = Tokenizer.from_file(args.tokenizer)
    cfg.vocab_size = tok.get_vocab_size()

    text = Path(args.data).read_text(encoding="utf-8")
    ids = torch.tensor(tok.encode(text).ids, dtype=torch.long)
    if len(ids) <= cfg.max_seq_len + 1:
        raise ValueError("Corpus is too small for the configured max_seq_len.")

    model = Nexora1Model(cfg).to(device)
    print(f"Initialized {cfg.name} from scratch: {model.num_parameters():,} params on {device}")

    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, betas=(0.9, 0.95), weight_decay=0.1)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    warmup = max(1, args.steps // 10)

    model.train()
    for step in range(args.steps):
        lr = get_lr(step, args.steps, args.lr, warmup)
        for group in optimizer.param_groups:
            group["lr"] = lr

        starts = torch.randint(0, len(ids) - cfg.max_seq_len - 1, (args.batch_size,))
        x = torch.stack([ids[s : s + cfg.max_seq_len] for s in starts]).to(device)
        y = torch.stack([ids[s + 1 : s + cfg.max_seq_len + 1] for s in starts]).to(device)

        optimizer.zero_grad(set_to_none=True)
        _, loss = model(x, y)
        assert loss is not None
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()

        if step % 20 == 0 or step == args.steps - 1:
            ppl = math.exp(min(20.0, loss.item()))
            print(f"step {step:4d}/{args.steps} | loss {loss.item():.4f} | ppl {ppl:.2f} | lr {lr:.2e}")

    ckpt_path = out_dir / f"{cfg.name}.pt"
    torch.save({"config": cfg.__dict__, "model_state": model.state_dict()}, ckpt_path)
    print(f"Saved checkpoint to {ckpt_path}")


if __name__ == "__main__":
    main()
