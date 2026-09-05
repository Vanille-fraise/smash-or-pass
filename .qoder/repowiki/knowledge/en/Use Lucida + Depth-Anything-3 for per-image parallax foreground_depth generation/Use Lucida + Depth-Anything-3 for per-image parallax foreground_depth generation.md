---
kind: design
name: Use Lucida + Depth-Anything-3 for per-image parallax foreground/depth generation
source: session
category: adr
---

# Use Lucida + Depth-Anything-3 for per-image parallax foreground/depth generation

_Source: coding plans from commit period e54a91f → 9944aa9 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
Decks need a Balatro Hologram-style effect (transparent foreground + depth layer) generated at publish time. The pipeline must handle three image categories: already-transparent images, images with black/white border backgrounds, and other non-transparent images, while running on an Apple M2 with limited RAM.

## Decision drivers
- per-image decision logic to minimize model inference cost
- MPS/CPU compatibility without xformers
- Apache-2.0 licensing for models
- idempotent outputs under local-work

## Considered options
- **Lucida segmentation + DA3 depth map** — pros: produces clean RGBA foreground and normalized grayscale depth; runs on MPS/CPU via attention fallback; Apache-2.0 variants available; cons: requires Python venv with torch; downloads model weights once to HF cache
- **Depth-Anything-V2 small as fallback** _(rejected)_ — pros: pip-installable, same depth-map output shape; cons: only used if DA3 cannot run; not the primary choice
- **Server-side GPU or cloud inference** _(rejected)_ — pros: offloads compute; cons: adds external dependency and latency; rejected in favor of local MPS/CPU execution

## Decision
Adopt a two-stage pipeline: Lucida (`egeorcun/lucida`) for foreground alpha segmentation followed by Depth-Anything-3 (`depth-anything/DA3-SMALL`) for a masked depth map, with transparent images skipped and black/white border backgrounds detected early to reuse known foregrounds.

## Consequences
Outputs land in `local-work/parallax/<list>/` alongside a `report.json` tracking decisions, models run, and timings. The TS wrapper in `src/lib/imagePipeline.ts` spawns the Python CLI but is not yet wired into `/api/moderation/check-list`; integration (status message swap, client flow hook) is deferred to a follow-up task.