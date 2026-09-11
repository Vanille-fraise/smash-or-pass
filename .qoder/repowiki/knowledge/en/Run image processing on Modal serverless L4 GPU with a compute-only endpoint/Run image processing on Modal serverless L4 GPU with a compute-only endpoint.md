---
kind: design
name: Run image processing on Modal serverless L4 GPU with a compute-only endpoint
source: session
category: adr
---

# Run image processing on Modal serverless L4 GPU with a compute-only endpoint

_Source: coding plans from commit period f7e22b2 → 00b6178 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
Card images need background matting (Lucida), depth estimation (Depth-Anything-3), and scalar precomputation for parallax. Running this heavy GPU work locally or on Vercel is infeasible; the previous implementation spawned local processes that could not scale.

## Decision drivers
- GPU compute availability
- cost control under free tier
- no DB access from GPU workers
- idempotent resumable backfill

## Considered options
- **Local spawn-based pipeline (existing `imagePipeline.ts`)** _(rejected)_ — pros: no external service, simple to run locally; cons: requires GPU on dev machines, cannot batch efficiently, no budget guard, caused $25 overnight bill when misused
- **Modal serverless L4 GPU endpoint** — pros: on-demand GPU, single warm container per batch, presigned R2 uploads keep it stateless, cheap idle via short scaledown_window; cons: cold start latency, requires secrets management, needs careful batching to avoid multiple containers

## Decision
Deploy a Modal FastAPI endpoint (`scripts/image-pipeline/modal/modal_app.py`) that fetches source images, runs classification + Lucida matting + DA3 depth, computes color/depth scalars matching the frontend, PUTs PNGs to R2 via presigned URLs, and returns JSON. All Neon writes stay in TypeScript via `src/lib/cardImagePipeline.ts`; Modal holds no DB access. Baked model weights and a short `scaledown_window=60` keep cold starts minimal; only one container is allowed at a time (`max_containers=1`).

## Consequences
Heavy image work is offloaded from Node/Vercel; costs are bounded by per-request budgets and a hard `timeout`. The client must call the endpoint through `processCards()`, which batches a whole list into one request and retries failed items via the `card_images.status` queue. Backfill and moderation `after()` hook share the same module.