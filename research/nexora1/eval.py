"""Evaluate a NEXORA-1 checkpoint (perplexity + greedy sample generation)."""

from __future__ import annotations

import argparse
import math
from pathlib import Path
import torch
from tokenizers import Tokenizer

from config import Nexora1Config
from model import Nexora1Model


@torch.no_grad()
def evaluate_perplexity(model: Nexora1Model, ids: torch.Tensor, max_len: int, device: torch.device) -> float:
    model.eval()
    losses: list[float] = []
    for start in range(0, len(ids) - max_len - 1, max_len):
        x = ids[start : start + max_len].unsqueeze(0).to(device)
        y = ids[start + 1 : start + max_len + 1].unsqueeze(0).to(device)
        _, loss = model(x, y)
        if loss is not None:
            losses.append(loss.item())
    if not losses:
        raise ValueError("Validation corpus is too small for the configured max_seq_len.")
    avg_loss = sum(losses) / len(losses)
    return math.exp(min(20.0, avg_loss))


@torch.no_grad()
def generate_greedy(
    model: Nexora1Model, tok: Tokenizer, prompt: str, max_new_tokens: int, device: torch.device
) -> str:
    model.eval()
    ids = tok.encode(prompt).ids
    idx = torch.tensor([ids], dtype=torch.long, device=device)
    for _ in range(max_new_tokens):
        idx_cond = idx[:, -model.cfg.max_seq_len :]
        logits, _ = model(idx_cond)
        next_token = logits[:, -1, :].argmax(dim=-1, keepdim=True)
        idx = torch.cat([idx, next_token], dim=1)
    return tok.decode(idx[0].tolist())


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate NEXORA-1 checkpoint")
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--tokenizer", required=True)
    parser.add_argument("--val-data", help="Optional validation plain-text file")
    parser.add_argument("--prompt", default="NEXORA-1 is")
    parser.add_argument("--max-new-tokens", type=int, default=32)
    args = parser.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    ckpt = torch.load(args.checkpoint, map_location=device, weights_only=False)
    cfg = Nexora1Config(**ckpt["config"])
    model = Nexora1Model(cfg).to(device)
    model.load_state_dict(ckpt["model_state"])
    tok = Tokenizer.from_file(args.tokenizer)

    if args.val_data:
        text = Path(args.val_data).read_text(encoding="utf-8")
        ids = torch.tensor(tok.encode(text).ids, dtype=torch.long)
        ppl = evaluate_perplexity(model, ids, cfg.max_seq_len, device)
        print(f"Validation perplexity: {ppl:.2f}")

    sample = generate_greedy(model, tok, args.prompt, args.max_new_tokens, device)
    print(f"Sample output:\n{sample}")


if __name__ == "__main__":
    main()
