"""Export a trained NEXORA-1 PyTorch checkpoint to ONNX for Android & Windows local inference."""

from __future__ import annotations

import argparse
from pathlib import Path
import torch

from config import Nexora1Config
from model import Nexora1Model


class _ExportWrapper(torch.nn.Module):
    def __init__(self, model: Nexora1Model) -> None:
        super().__init__()
        self.model = model

    def forward(self, input_ids: torch.Tensor) -> torch.Tensor:
        logits, _ = self.model(input_ids, None)
        return logits


def main() -> None:
    parser = argparse.ArgumentParser(description="Export NEXORA-1 checkpoint to ONNX")
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--output", default="artifacts/nexora-1.onnx")
    parser.add_argument("--seq-len", type=int, default=64)
    parser.add_argument("--opset", type=int, default=17)
    args = parser.parse_args()

    ckpt = torch.load(args.checkpoint, map_location="cpu", weights_only=False)
    cfg = Nexora1Config(**ckpt["config"])
    model = Nexora1Model(cfg)
    model.load_state_dict(ckpt["model_state"])
    model.eval()

    seq_len = min(args.seq_len, cfg.max_seq_len)
    dummy = torch.zeros((1, seq_len), dtype=torch.long)
    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    torch.onnx.export(
        _ExportWrapper(model),
        (dummy,),
        str(out_path),
        input_names=["input_ids"],
        output_names=["logits"],
        dynamic_axes={"input_ids": {0: "batch", 1: "seq"}, "logits": {0: "batch", 1: "seq"}},
        opset_version=args.opset,
    )
    print(f"Exported {cfg.name} to {out_path}")


if __name__ == "__main__":
    main()
