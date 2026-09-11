---
kind: design
name: Smooth the displacement field at silhouette edges via mip-blended depth in the vertex shader
source: session
category: adr
---

# Smooth the displacement field at silhouette edges via mip-blended depth in the vertex shader

_Source: coding plans from commit period c654eb4 → 590b19b — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
Even after capping step height with `edgeJump`, the displacement field still jumps at the silhouette because vertices inside vs outside the mask sample different depths, leaving ~1px notches per vertex cell on high-contrast edges.

## Decision drivers
- silhouette smoothness without changing geometry
- keep interior parallax detail intact
- no pipeline/asset/DB changes

## Considered options
- **Mip-averaged depth sampled at explicit LOD in vertex shader** — pros: single mechanism; footprint sized in texture px; renormalized by coverage so it ramps to zero outside the band; preserves interior detail when blended only near the edge ring; cons: requires mips (already present via `makeTexture`); WebGL2-only `texture2DLod`
- **Increase grid segments to resolve the jump** _(rejected)_ — pros: simple change; cons: more vertices, higher fill; does not remove the underlying discontinuity
- **Post-process AA on the rendered card** _(rejected)_ — pros: does not touch shader math; cons: blurs everything; harder to tune per-card

## Decision
In the vertex shader, blend sharp mip-0 depth with a mip-LOD-sampled, alpha-renormalized depth weighted by a ring around the mask edge (`w = 1.0 - smoothstep(0.75, 0.95, mL.a)`). The blending footprint is expressed in vertex cells (`DEFAULT_EDGE_SMOOTH_CELLS = 2.5`) so the 160-segment grid resolves the transition. The existing `edgeJump` clamp remains as a stretch backstop.

## Consequences
Silhouette notches are removed while interior parallax stays sharp. The effect is live-tunable via the preview panel's Edge smooth slider without rebuilding the scene. No production defaults change.