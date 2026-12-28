# Changelog — NEXORA AI / NEXORA-1

## 2026-12-28
- **Audit Report:** Added `docs/NEXORA_1_AUDIT_REPORT.md` documenting verified architecture, AI inventory, model weights status (untrained), Android/Windows hardware specs, risks, and roadmap.
- **Model Registry:** Added `src/lib/ai/model-registry.ts` separating proprietary untrained `NEXORA-1` presets from active third-party routed models.
- **Creative Engine:** Added `src/lib/engines/creative/index.ts` (Image, Video, Audio adapters with explicit `origin` labeling).
- **Research Tooling:** Added `research/nexora1/eval.py` (validation perplexity + greedy generation) and `research/nexora1/export_onnx.py` (ONNX export for Android & Windows).
- **NEXORA-1 Phase 3 (`c96741c`):** Added `src/lib/engines/coding/index.ts` and `src/lib/engines/agent/planner.ts`.
- **NEXORA-1 Phase 2 (`73bede2`):** Added `src/lib/plugins/sdk.ts` and `src/lib/plugins/README.md` with deny-all permission model.
- **UI Redesign (`d0a2030`):** Deep black & midnight navy palette with electric-blue/violet accents, gradient logo, and glassmorphic header.
- **NEXORA-1 Phase 0 & 1 (`0a2e30d`):** Added `origin: "nexora" | "third_party"` tagging, `/research/` `.gcloudignore` isolation, and PyTorch `config.py`, `model.py`, `tokenizer.py`, `train.py`.

## 2026-12-27
- **Official Showcase Website (`14a36e6`):** Added `/showcase`, `/api/contact`, `sitemap.xml`, and `robots.txt` (deployed to Cloud Run `nexora-00013-xtl`).
- **Owner & Licensing:** Proprietary Commercial License (`10811a4`), `OWNER_EMAIL=jothsinghhar@gmail.com` (`4a04d95`), owner-signed `.aab`/`.apk` (`7313b7c`).

## 2026-12-26
- **Flutter Android App:** Added persistent email/password login (`ad8737e`), Account/Manage Users/Sign Out card (`afcfd15`), and smooth streaming chat (`28bed92`).
- **Cloud Run Backend:** Fixed `.gcloudignore` `/mobile/` route exclusion (`2025ee7`), configured live `OPENROUTER_API_KEY`, added Google OAuth routes & MCP Plugins panel (`0727fc8`).
