---
kind: design
name: Add occlusion-aware warp render mode as preview-only alternative to displaced mesh
source: session
category: adr
---

# Add occlusion-aware warp render mode as preview-only alternative to displaced mesh

_Source: coding plans from commit period c654eb4 → 590b19b — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The existing displaced-grid renderer produces two artifacts on cutout cards: a staircase outline from vertex-cell sampling and smeared disocclusion bands where triangles straddle depth discontinuities because the renderer has no knowledge of what lies behind.

## Decision drivers
- preview quality for cutout cards
- zero cost to production (no geometry rebuild, no new assets)
- tunable toggle for A/B evaluation

## Considered options
- **Displaced mesh (current path)** — pros: mature, used in production; simple draw call; cons: staircase silhouettes at low segment counts; smear across depth discontinuities
- **Backward warp with per-fragment occlusion test** _(rejected)_ — pros: smooth silhouette via per-fragment alpha/depth; clean disocclusion by falling back to at-rest texel or transparency; static 1-segment quad avoids re-tessellation; cons: extra texture lookups per fragment; preview-only until rollout decision

## Decision
Introduce a `warp` render mode alongside the existing `mesh` mode. The warp branch keeps the mesh static and displaces per fragment using a backward solve (`p = q - off(q)`) plus an occlusion consistency check (`length((q2-q)*uRes) > uHoleTolPx`). Disoccluded pixels resolve to transparent for cutouts and to the at-rest texel for scene cards. Production stays on `mesh` via `DEFAULT_RENDER_MODE = 'mesh'` and is wired only through the preview panel.

## Consequences
Preview users can switch between mesh and warp to evaluate cutout quality without any pipeline or asset changes. Rollout to production will be a single constant flip once the warp look is approved. Scene-card disocclusion uses a static background band that could later be replaced by an inpainted plate if unsatisfactory.