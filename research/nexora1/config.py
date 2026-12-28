"""Model configuration presets for NEXORA-1 foundation-model research."""

from dataclasses import dataclass


@dataclass
class Nexora1Config:
    name: str
    vocab_size: int = 32768
    max_seq_len: int = 512
    dim: int = 384
    n_layers: int = 6
    n_heads: int = 6
    n_kv_heads: int = 2
    hidden_dim: int = 1024
    dropout: float = 0.0
    norm_eps: float = 1e-6
    rope_theta: float = 10000.0


PRESETS: dict[str, Nexora1Config] = {
    # ~4.5-5M params: fast CPU-friendly verification & first real training run.
    "nano": Nexora1Config(
        name="nexora-1-nano",
        vocab_size=4096,
        max_seq_len=256,
        dim=256,
        n_layers=4,
        n_heads=4,
        n_kv_heads=2,
        hidden_dim=768,
    ),
    # ~30M params: fast verification of tokenizer, training loop, and checkpoints.
    "tiny": Nexora1Config(
        name="nexora-1-tiny",
        vocab_size=32768,
        max_seq_len=512,
        dim=384,
        n_layers=6,
        n_heads=6,
        n_kv_heads=2,
        hidden_dim=1024,
    ),
    # ~150M params: single 24GB GPU research & SFT experiments.
    "mini": Nexora1Config(
        name="nexora-1-mini",
        vocab_size=32768,
        max_seq_len=1024,
        dim=768,
        n_layers=12,
        n_heads=12,
        n_kv_heads=4,
        hidden_dim=2048,
    ),
    # ~1B params: multi-GPU or cloud GPU research milestone.
    "small": Nexora1Config(
        name="nexora-1-small",
        vocab_size=65536,
        max_seq_len=2048,
        dim=2048,
        n_layers=20,
        n_heads=16,
        n_kv_heads=4,
        hidden_dim=5632,
    ),
}
