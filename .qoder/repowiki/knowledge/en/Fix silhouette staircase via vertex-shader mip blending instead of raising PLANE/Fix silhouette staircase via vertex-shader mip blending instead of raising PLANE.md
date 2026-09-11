---
kind: design
name: Fix silhouette staircase via vertex-shader mip blending instead of raising PLANE_SEGMENTS
source: session
category: adr
---

# Fix silhouette staircase via vertex-shader mip blending instead of raising PLANE_SEGMENTS

_Source: coding plans from commit period 88a5199 → 1322f87 — records intent at planning time; the implementation may lag or differ._

## Context
The edgeJump clamp caps step height but the displacement field still jumps at the silhouette, leaving ~1px notches per vertex cell on high-contrast edges. Raising PLANE_SEGMENTS from 160 to 320 would only halve notch width while quadrupling vertex/triangle cost for no visual gain.

## Decision drivers
- visual quality at the mask edge
- GPU cost (vertex count)
- no pipeline/asset changes
- tunable runtime control

## Considered options
- **Raise PLANE_SEGMENTS to 320+** _(rejected)_ — pros: finer serration; cons: 4x vertex/triangle cost; still aliased without smoothing; only resolves a pixel-fixed band already covered by 160 segments
- **Vertex-shader blend sharp mip-0 depth with coverage-renormalized mip-L depth in an edge ring** — pros: removes quantization notches, keeps interior parallax detail, tunable via `edgeSmoothCells`, no asset/pipeline changes; cons: adds two extra texture samples and uniforms to the vertex shader
- **Post-process AA pass or fragment-only fix** — pros: keeps vertex shader simple; cons: would require new render passes or fragment-side logic that cannot access the needed mip LODs cleanly

## Decision
Blend the sharp mip-0 depth with a coverage-renormalized mip-L depth weighted by an alpha-based ring (`w = 1 - smoothstep(0.75, 0.95, mL.a)`) so smoothing applies only around the mask edge. The footprint is sized in vertex cells (~2.5 cells default) so the 160-segment grid resolves it by construction. A runtime `edgeSmoothCells` slider controls the transition width without rebuilding the scene.

## Consequences
Silhouette staircasing disappears while keeping PLANE_SEGMENTS=160 and the existing edgeJump clamp as a backstop. Interior parallax stays on mip-0 detail; outside the mask depth ramps linearly to zero using a coverage floor (`max(a, EDGE_COVERAGE)`). The feature is exposed via a tuning parameter so residual ripples on specific cards can be widened without code changes.