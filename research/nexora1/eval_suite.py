"""Comprehensive evaluation suite for NEXORA-1 models.

Tests 8 categories: greetings, general_knowledge, math, science,
reasoning, programming, conversation, instruction_following.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import torch
from tokenizers import Tokenizer

from config import Nexora1Config
from model import Nexora1Model
from eval import generate_greedy

EVAL_PROMPTS = [
    ("greetings", "hey"),
    ("greetings", "who are you"),
    ("general_knowledge", "what is the capital of India"),
    ("general_knowledge", "what is the capital of France"),
    ("math", "what is 2 + 2"),
    ("math", "what is 6 * 6"),
    ("science", "what is water made of"),
    ("science", "what is gravity"),
    ("reasoning", "if all cats are animals and Whiskers is a cat, what is Whiskers"),
    ("reasoning", "which is bigger, 0.5 or 0.25"),
    ("programming", "write hello world in Python"),
    ("programming", "what is HTML"),
    ("conversation", "how are you"),
    ("conversation", "thank you"),
    ("instruction_following", "reply with just the word OK"),
    ("instruction_following", "name three primary colors"),
]


def repetition_ratio(text: str) -> float:
    words = text.lower().split()
    if len(words) < 4:
        return 0.0
    unique = len(set(words))
    return round(1.0 - (unique / len(words)), 3)


def evaluate_checkpoint(label: str, path: str, tok: Tokenizer, wrap_chat: bool) -> dict:
    device = torch.device("cpu")
    p = Path(path)
    if not p.exists():
        return {"label": label, "path": path, "status": "missing_checkpoint", "results": []}

    ckpt = torch.load(p, map_location=device, weights_only=False)
    cfg = Nexora1Config(**ckpt["config"])
    model = Nexora1Model(cfg)
    model.load_state_dict(ckpt["model_state"])
    model.eval()
    non_finite = sum(int((~torch.isfinite(param)).sum().item()) for param in model.parameters())

    results = []
    non_empty = 0
    rep_scores = []
    for cat, prompt in EVAL_PROMPTS:
        inp = f"User: {prompt.lower()}\nAssistant:" if wrap_chat else prompt
        raw = generate_greedy(model, tok, inp, 28, device)
        gen = raw[len(inp):] if raw.startswith(inp) else raw
        gen = gen.split("\nUser:")[0].split("\n\n")[0].strip()
        if gen:
            non_empty += 1
        rep = repetition_ratio(gen)
        rep_scores.append(rep)
        results.append({
            "category": cat,
            "prompt": prompt,
            "response": gen,
            "repetition": rep,
        })

    return {
        "label": label,
        "path": path,
        "status": "ok",
        "params": model.num_parameters(),
        "non_finite": non_finite,
        "non_empty_rate": round(non_empty / len(EVAL_PROMPTS), 3),
        "avg_repetition": round(sum(rep_scores) / len(rep_scores), 3),
        "results": results,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Run NEXORA-1 8-category eval suite")
    parser.add_argument("--output", required=True, help="Output JSON report path")
    parser.add_argument("--nano-ckpt", default="runs/nano_sft/checkpoint_sft.pt")
    parser.add_argument("--tiny-ckpt", default="runs/tiny_exp1/checkpoint_best.pt")
    parser.add_argument("--nano-wrap", action="store_true", default=True)
    parser.add_argument("--tiny-wrap", action="store_true", default=False)
    args = parser.parse_args()

    tok = Tokenizer.from_file("artifacts/tokenizer.json")
    report = {
        "models": [
            evaluate_checkpoint("NEXORA-1 Nano", args.nano_ckpt, tok, args.nano_wrap),
            evaluate_checkpoint("NEXORA-1 Tiny", args.tiny_ckpt, tok, args.tiny_wrap),
            {"label": "NEXORA-1 Mini", "path": None, "status": "untrained", "results": []},
            {"label": "NEXORA-1 Small", "path": None, "status": "untrained", "results": []},
        ]
    }
    Path(args.output).parent.mkdir(parents=True, exist_ok=True)
    Path(args.output).write_text(json.dumps(report, indent=2), encoding="utf-8")
    for m in report["models"]:
        print(
            f"{m['label']:16s} | status={m['status']:10s} | "
            f"non_empty={m.get('non_empty_rate', 'N/A')} | "
            f"avg_rep={m.get('avg_repetition', 'N/A')}"
        )


if __name__ == "__main__":
    main()
