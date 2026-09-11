---
kind: design
name: Per-card silhouette depth-step clamping via precomputed edgeJump
source: session
category: adr
---

# Per-card silhouette depth-step clamping via precomputed edgeJump

_Source: coding plans from commit period a55c39d → 4ab69dd — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
Cards with sharp depth discontinuities at their silhouettes produce visible staircase artifacts when parallax is applied, because the vertex-grid quantization amplifies the jump. The artifact magnitude depends on per-image geometry, so a uniform depth-gain reduction would degrade good cards.

## Decision drivers
- eliminate staircasing on high-contrast silhouette cards
- preserve internal parallax on clean cards
- keep rigid float feel untouched
- avoid reprocessing R2 assets

## Considered options
- **Global depth-gain cap** — pros: simplest change; no new data or pipeline work; cons: degrades all cards including those that are fine; cannot target only problematic silhouettes
- **Reprocess depth PNGs to dilate outside mask (root cause fix)** — pros: addresses artifact at source; cons: requires GPU/CPU reprocessing of all R2 assets; out of scope for this period
- **Per-card edgeJump metric + uDepthGain clamp** — pros: targets only offending cards; tunable via maxEdgeStep; null rows fall through to current behavior; cons: adds DB column, pipeline computation, and client-side mirror

## Decision
Measure a per-image `edgeJump` scalar in the image pipeline (numpy) and persist it in `cardImages.edge_jump`; at render time compute predicted step height from `STRENGTH_HOVER`, `uDepthGain`, `edgeJump`, and `scale`, then clamp `uDepthGain` by `max(predicted, 1e-4) / params.maxEdgeStep`. A client-side mirror of `compute_edge_jump` falls back when precomputed values are missing (dev preview). Default `maxEdgeStep` is 1.5 px and exposed as a motion tuning field.

## Consequences
Adds a nullable `edge_jump` column and a Drizzle migration; the image pipeline and local runner must both implement `compute_edge_jump` to keep the contract in sync. Existing rows without `edge_jump` behave as before (no clamp), enabling a resumable backfill script that downloads depth PNGs from R2 and updates them offline. Tuning via `maxEdgeStep` lets operators dial the trade-off between eliminating staircasing and preserving internal parallax.