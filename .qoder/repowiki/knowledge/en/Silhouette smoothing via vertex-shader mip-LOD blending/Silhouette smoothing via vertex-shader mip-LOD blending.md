---
kind: design
name: Silhouette smoothing via vertex-shader mip-LOD blending
source: session
category: adr
---

# Silhouette smoothing via vertex-shader mip-LOD blending

_Source: coding plans from commit period 590b19b → 88a5199 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The depth-to-mask boundary in the parallax shader produces ~1px notches per vertex cell on high-contrast cutouts because vertices inside vs outside the mask jump between sharp and zeroed depth. A PLANE_SEGMENTS increase would only halve notch width at 4× triangle cost and does not remove aliasing.

## Decision drivers
- visual quality at silhouette edges
- no pipeline/asset changes
- preserving interior parallax detail
- low runtime cost

## Considered options
- **Increase PLANE_SEGMENTS (e.g. 160→320)** _(rejected)_ — pros: finer serration, no shader change; cons: still aliased; 4× vertex/triangle cost; only halves notch width without eliminating it
- **Post-process AA on the final image** _(rejected)_ — pros: could smooth edges globally; cons: would blur interior parallax too; adds a full-screen pass
- **Vertex-shader blend of mip-0 depth with a coverage-renormalized lower mip, masked by an edge ring** — pros: smooths only in a narrow ring around the silhouette; keeps mip-0 detail in the interior; uses existing mips; no asset or DB changes; tunable via `uEdgeLod`/`uEdgeCov` uniforms; cons: requires GLSL ES 1.00 `texture2DLod` support (WebGL2-only); introduces two new uniforms and a small per-vertex branch

## Decision
In the vertex shader, mix the sharp mip-0 depth with a lower-mip depth renormalized by alpha using a ring weight `w = 1 - smoothstep(0.75, 0.95, mL.a)` so only the ~2-cell edge band is smoothed while the interior stays sharp. The LOD is driven by `edgeSmoothCells * (W / PLANE_SEGMENTS)` so the footprint scales with canvas size and resolution.

## Consequences
Residual silhouette notches are removed without changing PLANE_SEGMENTS, assets, or the fragment shader. The clamp from the prior commit remains as a differential backstop. Tunability lands in the preview panel under 'Edge smooth' (`DEFAULT_EDGE_SMOOTH_CELLS = 2.5`, adjustable 0.1x–10x). WebGL2 is required for `texture2DLod`; on non-WebGL2 targets the code path must be guarded or fall back to the pre-smooth behavior.