# NEXORA-1 — Complete Project Audit & Technical Report

**Owner:** Harjot Singh  
**Organization:** NEXORA AI  
**Repository:** `jothsinghhar-lgtm/nexora` (`PRIVATE`)  
**Audit Date:** 2026-12-28

---

## 1. Current Project Architecture
- **Web Frontend:** Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript `5`, Tailwind CSS `4.3.3`
- **Backend API:** Next.js Route Handlers (`src/app/api/**`) on Node.js 22
- **Database:** SQLite (`prisma/dev.db`) via Prisma `6.19.3` *(Note: ephemeral on Cloud Run until migrated to PostgreSQL/Firestore)*
- **Authentication:** Custom `bcryptjs` + HMAC-SHA256 DB sessions in `HttpOnly`, `SameSite=Lax` cookies (`nexora_session`), RBAC (`ADMIN` / `USER`), `OWNER_EMAIL=jothsinghhar@gmail.com`
- **Android App:** Native **Flutter** (`mobile/`, Dart SDK `^3.14.0`, Material 3, `com.nexora.studio`, `v3.0.0+5`), owner-signed `.aab` & `.apk`
- **Public Showcase:** Isolated module at `/showcase` with SEO `sitemap.xml`, `robots.txt`, and spam-protected `/api/contact`
- **Hosting:** Google Cloud Run (`asia-southeast1`, `https://nexora-ai-app.cloud.run`)

## 2. Current AI Provider & Agent Inventory
| Component | Path | Status | Origin |
|---|---|---|---|
| **OpenRouter Cloud Proxy** | `src/lib/ai/nexora-cloud.ts` | Active on Cloud Run (`OPENROUTER_API_KEY`) | `third_party` |
| **Mobile Chat / Models API** | `src/app/api/mobile/chat`, `models` | Active (`HTTP 200` verified) | `third_party` |
| **Web Chat Streaming API** | `src/app/api/conversations/[id]/messages` | Active (Ollama → Cloud → Demo fallback) | `third_party` |
| **Local Ollama Adapter** | `src/lib/ai/ollama.ts` | Optional (local/Docker only) | `third_party` |
| **SearXNG Search Adapter** | `src/lib/ai/searxng.ts` | Optional (local/Docker only) | `third_party` |
| **Autonomous Agent** | `src/lib/ai/agent.ts` + `src/lib/engines/agent/planner.ts` | Active (bounded tool-calling) | `nexora` |
| **RAG Knowledge Base** | `src/lib/ai/rag.ts` | Active (TF-IDF + optional embeddings) | `nexora` |
| **Demo Fallback** | `src/lib/ai/demo-fallback.ts` | Active when providers offline | `nexora` |

## 3. NEXORA-1 Training Status & Weights Audit
- **Actual trained weights exist?** **NO.** Zero `.pt` / `.safetensors` / `.onnx` checkpoints exist yet.
- **Architecture implemented:** Decoder-only Transformer in PyTorch (`research/nexora1/model.py`) with **RoPE**, **RMSNorm**, **SwiGLU**, **Grouped-Query Attention (GQA)**, and tied embeddings — initialized from random weights.
- **Tokenizer implemented:** Custom BPE trainer (`research/nexora1/tokenizer.py`).
- **Configured presets (`research/nexora1/config.py`):**
  - `nexora-1-tiny`: ~30M params (`dim=384`, `n_layers=6`, `n_heads=6`, `n_kv_heads=2`, `max_seq_len=512`, `vocab=32768`)
  - `nexora-1-mini`: ~150M params (`dim=768`, `n_layers=12`, `n_heads=12`, `n_kv_heads=4`, `max_seq_len=1024`, `vocab=32768`)
  - `nexora-1-small`: ~1B params (`dim=2048`, `n_layers=20`, `n_heads=16`, `n_kv_heads=4`, `max_seq_len=2048`, `vocab=65536`)
- **Rule enforced:** Existing cloud providers are **NOT** removed and **NOT** labeled as NEXORA-1. Every preset carries `origin: "nexora" | "third_party"`.

## 4. Android & Windows Local AI Compatibility
| Platform | Minimum Spec | Recommended Spec | Runtime Target |
|---|---|---|---|
| **Android** | 6 GB RAM, ARM64 (`arm64-v8a`), 1 GB free storage | 8–12 GB RAM, 4+ GB free storage | ONNX Runtime Mobile (INT4/INT8 quantized `tiny`/`mini`) |
| **Windows PC** | 8 GB RAM, x64 CPU, 5 GB free SSD | 16–32 GB RAM, NVIDIA GPU (8–24 GB VRAM) | ONNX Runtime / PyTorch (`tiny`/`mini`/`small`) |

## 5. Major Technical Risks & Mitigations
1. **Ephemeral SQLite on Cloud Run:** Redeploys reset registered users. *Mitigation:* Migrate to PostgreSQL when owner approves.
2. **Compute cost for pretraining:** Training competitive foundation models requires substantial GPUs and curated licensed corpora. *Mitigation:* Start with `tiny` (CPU/free GPU), never launch paid GPU runs without owner approval.
3. **Mobile memory limits:** Unquantized models will OOM on phones. *Mitigation:* Export ONNX + quantize before bundling/downloading to Android.
4. **Security:** Untrusted generated code must stay isolated (sandboxed `iframe`, no arbitrary host shell).

## 6. Roadmap Status
- **Phase 0 & 1 (Audit, Model Origin Tagging, PyTorch Scaffold):** Complete (`0a2e30d`)
- **Phase 2 (Plugin SDK & Deny-All Permissions):** Complete (`73bede2`)
- **Phase 3 (Coding Engine Contracts & Agent Planner):** Complete (`c96741c`)
- **Phase 4 (Creative Engine Adapters, Model Registry, Eval & ONNX Export):** In progress (this update)
- **Phase 5 (Persistent DB, Quantized Android/Windows Local Runtime, Live NEXORA-1 Training):** Planned (requires dataset + compute approval)
