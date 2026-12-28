"""Reproducible PyTorch training loop for NEXORA-1 from randomly initialized weights.

Supports validation tracking, JSONL metrics logging, atomic checkpointing, and resume.
"""

from __future__ import annotations

import argparse
import json
import math
import shutil
import time
from dataclasses import asdict
from pathlib import Path
import torch
from tokenizers import Tokenizer

from config import PRESETS, Nexora1Config
from model import Nexora1Model


def get_lr(step: int, max_steps: int, base_lr: float, warmup_steps: int) -> float:
    if step < warmup_steps:
        return base_lr * (step + 1) / max(1, warmup_steps)
    progress = (step - warmup_steps) / max(1, max_steps - warmup_steps)
    return base_lr * 0.5 * (1.0 + math.cos(math.pi * min(1.0, progress)))


@torch.no_grad()
def evaluate_loss(
    model: Nexora1Model,
    ids: torch.Tensor,
    seq_len: int,
    batch_size: int,
    device: torch.device,
    max_batches: int = 8,
) -> float:
    model.eval()
    losses: list[float] = []
    max_start = len(ids) - seq_len - 1
    if max_start <= 0:
        raise ValueError("Validation corpus is too small for the configured max_seq_len.")
    for _ in range(max_batches):
        starts = torch.randint(0, max_start, (batch_size,))
        x = torch.stack([ids[s : s + seq_len] for s in starts]).to(device)
        y = torch.stack([ids[s + 1 : s + seq_len + 1] for s in starts]).to(device)
        _, loss = model(x, y)
        if loss is not None:
            losses.append(loss.item())
    model.train()
    return sum(losses) / len(losses)


def save_checkpoint_atomic(path: Path, payload: dict) -> None:
    tmp = path.with_suffix(".tmp")
    torch.save(payload, tmp)
    tmp.replace(path)


def main() -> None:
    parser = argparse.ArgumentParser(description="Train NEXORA-1 from scratch")
    parser.add_argument("--preset", choices=list(PRESETS.keys()), default="nano")
    parser.add_argument("--data", required=True, help="Path to plain-text training corpus")
    parser.add_argument("--val-data", help="Optional path to plain-text validation corpus")
    parser.add_argument("--tokenizer", default="artifacts/tokenizer.json")
    parser.add_argument("--out-dir", default="runs/nano_exp1")
    parser.add_argument("--steps", type=int, default=300)
    parser.add_argument("--batch-size", type=int, default=4)
    parser.add_argument("--grad-accum", type=int, default=2)
    parser.add_argument("--lr", type=float, default=3e-4)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--threads", type=int, default=3)
    parser.add_argument("--eval-every", type=int, default=50)
    parser.add_argument("--save-every", type=int, default=50)
    parser.add_argument("--resume", help="Path to checkpoint_latest.pt to resume training")
    args = parser.parse_args()

    torch.manual_seed(args.seed)
    if args.threads > 0 and not torch.cuda.is_available():
        torch.set_num_threads(args.threads)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    tok = Tokenizer.from_file(args.tokenizer)
    start_step = 0
    best_val_loss = float("inf")

    if args.resume:
        ckpt = torch.load(args.resume, map_location=device, weights_only=False)
        cfg = Nexora1Config(**ckpt["config"])
        model = Nexora1Model(cfg).to(device)
        model.load_state_dict(ckpt["model_state"])
        optimizer = torch.optim.AdamW(
            model.parameters(), lr=args.lr, betas=(0.9, 0.95), weight_decay=0.1
        )
        optimizer.load_state_dict(ckpt["optimizer_state"])
        start_step = int(ckpt["step"]) + 1
        best_val_loss = float(ckpt.get("best_val_loss", float("inf")))
        print(f"Resumed {cfg.name} from step {start_step} (best_val_loss={best_val_loss:.4f})")
    else:
        cfg = PRESETS[args.preset]
        cfg.vocab_size = tok.get_vocab_size()
        model = Nexora1Model(cfg).to(device)
        optimizer = torch.optim.AdamW(
            model.parameters(), lr=args.lr, betas=(0.9, 0.95), weight_decay=0.1
        )
        print(f"Initialized {cfg.name} from scratch: {model.num_parameters():,} params on {device}")

    train_text = Path(args.data).read_text(encoding="utf-8")
    train_ids = torch.tensor(tok.encode(train_text).ids, dtype=torch.long)
    if len(train_ids) <= cfg.max_seq_len + 1:
        raise ValueError("Training corpus is too small for the configured max_seq_len.")

    val_ids = None
    if args.val_data:
        val_text = Path(args.val_data).read_text(encoding="utf-8")
        val_ids = torch.tensor(tok.encode(val_text).ids, dtype=torch.long)

    # Save exact experiment config for reproducibility
    (out_dir / "config.json").write_text(
        json.dumps(
            {
                "model": asdict(cfg),
                "params": model.num_parameters(),
                "args": vars(args),
                "train_tokens": len(train_ids),
                "val_tokens": len(val_ids) if val_ids is not None else 0,
                "device": str(device),
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    metrics_path = out_dir / "metrics.jsonl"
    warmup = max(1, args.steps // 10)
    t0 = time.time()

    model.train()
    for step in range(start_step, args.steps):
        lr = get_lr(step, args.steps, args.lr, warmup)
        for group in optimizer.param_groups:
            group["lr"] = lr

        optimizer.zero_grad(set_to_none=True)
        accum_loss = 0.0
        for _ in range(args.grad_accum):
            starts = torch.randint(0, len(train_ids) - cfg.max_seq_len - 1, (args.batch_size,))
            x = torch.stack([train_ids[s : s + cfg.max_seq_len] for s in starts]).to(device)
            y = torch.stack([train_ids[s + 1 : s + cfg.max_seq_len + 1] for s in starts]).to(device)
            _, loss = model(x, y)
            assert loss is not None
            (loss / args.grad_accum).backward()
            accum_loss += loss.item() / args.grad_accum

        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        if not math.isfinite(accum_loss):
            print(f"ERROR: non-finite loss ({accum_loss}) at step {step}. Stopping safely without overwriting checkpoints.", flush=True)
            break
        optimizer.step()

        is_last = step == args.steps - 1
        should_eval = step % args.eval_every == 0 or is_last
        should_save = step % args.save_every == 0 or is_last

        if should_eval:
            train_ppl = math.exp(min(20.0, accum_loss))
            val_loss = (
                evaluate_loss(model, val_ids, cfg.max_seq_len, args.batch_size, device)
                if val_ids is not None
                else None
            )
            val_ppl = math.exp(min(20.0, val_loss)) if val_loss is not None else None
            elapsed = time.time() - t0

            row = {
                "step": step,
                "train_loss": round(accum_loss, 4),
                "train_ppl": round(train_ppl, 2),
                "val_loss": round(val_loss, 4) if val_loss is not None else None,
                "val_ppl": round(val_ppl, 2) if val_ppl is not None else None,
                "lr": lr,
                "elapsed_s": round(elapsed, 1),
            }
            with metrics_path.open("a", encoding="utf-8") as f:
                f.write(json.dumps(row) + "\n")

            val_str = (
                f" | val_loss {val_loss:.4f} | val_ppl {val_ppl:.2f}"
                if val_loss is not None
                else ""
            )
            print(
                f"step {step:4d}/{args.steps} | loss {accum_loss:.4f} | ppl {train_ppl:.2f}{val_str} | lr {lr:.2e} | {elapsed:.1f}s",
                flush=True,
            )

            if val_loss is not None and val_loss < best_val_loss:
                free_mb = shutil.disk_usage(out_dir).free / (1024 * 1024)
                if free_mb < 500:
                    print(f"WARNING: low disk space ({free_mb:.0f} MB free). Skipping checkpoint_best save.", flush=True)
                else:
                    best_path = out_dir / "checkpoint_best.pt"
                    if best_path.exists():
                        shutil.copy2(best_path, out_dir / "checkpoint_best_prev.pt")
                    best_val_loss = val_loss
                    save_checkpoint_atomic(
                        best_path,
                        {
                            "config": asdict(cfg),
                            "model_state": model.state_dict(),
                            "optimizer_state": optimizer.state_dict(),
                            "step": step,
                            "best_val_loss": best_val_loss,
                        },
                    )

        if should_save:
            free_mb = shutil.disk_usage(out_dir).free / (1024 * 1024)
            if free_mb < 500:
                print(f"ERROR: low disk space ({free_mb:.0f} MB free). Stopping safely.", flush=True)
                break
            save_checkpoint_atomic(
                out_dir / "checkpoint_latest.pt",
                {
                    "config": asdict(cfg),
                    "model_state": model.state_dict(),
                    "optimizer_state": optimizer.state_dict(),
                    "step": step,
                    "best_val_loss": best_val_loss,
                },
            )

    print(f"Training complete. Checkpoints saved to {out_dir}")


if __name__ == "__main__":
    main()
