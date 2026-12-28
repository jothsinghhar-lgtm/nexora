"""Train a custom Byte-Pair Encoding (BPE) tokenizer for NEXORA-1."""

from __future__ import annotations

import argparse
from pathlib import Path
from tokenizers import Tokenizer, decoders, models, pre_tokenizers, trainers


SPECIAL_TOKENS = ["<|pad|>", "<|bos|>", "<|eos|>", "<|unk|>"]


def train_tokenizer(input_paths: list[str], output_path: str, vocab_size: int) -> None:
    tok = Tokenizer(models.BPE(unk_token="<|unk|>"))
    tok.pre_tokenizer = pre_tokenizers.ByteLevel(add_prefix_space=False)
    tok.decoder = decoders.ByteLevel()
    trainer = trainers.BpeTrainer(
        vocab_size=vocab_size,
        min_frequency=2,
        special_tokens=SPECIAL_TOKENS,
    )
    tok.train(input_paths, trainer=trainer)
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    tok.save(output_path)
    print(f"Saved NEXORA-1 tokenizer ({tok.get_vocab_size()} tokens) to {output_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train NEXORA-1 BPE tokenizer")
    parser.add_argument("--inputs", nargs="+", required=True, help="Text corpus files")
    parser.add_argument("--output", default="artifacts/tokenizer.json")
    parser.add_argument("--vocab-size", type=int, default=32768)
    args = parser.parse_args()
    train_tokenizer(args.inputs, args.output, args.vocab_size)
