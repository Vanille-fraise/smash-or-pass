---
kind: design
name: Overscan parallax plane by steady-hover displacement to eliminate crop line
source: session
category: adr
---

# Overscan parallax plane by steady-hover displacement to eliminate crop line

_Source: coding plans from commit period 5c36514 → 13a4587 — records intent at planning time; the implementation may lag or differ._

## Context
The displaced parallax plane was exactly camera-size, so tilting slid it inside its own window and exposed transparent canvas at the edges (a visible crop line). The vertex shader displacement is driven by live tuning variables, so the overscan must be recomputed every frame.

## Decision drivers
- no transparent edge exposure at any tilt
- live-tracking of `depthGain`, `maxDepth`, `maxEdgeStep`, `edgeJump`, `STRENGTH_HOVER`
- minimal visual side effect

## Considered options
- **Scale the mesh up by `1 + 2*margin/three.size` and counteract in shader via `uInvPlaneScale`** — pros: per-card dynamic overscan; shift clamped to steady-hover max; pixel-exact motion after zoom compensation
- **Build a larger `PlaneGeometry` once** _(rejected)_ — pros: no per-frame scale math; cons: cannot track live tuning changes without rebuild; less precise margin

## Decision
Compute per-frame `dispMax = uFloatBase + uDepthGain`, derive `shiftMaxX/Y` from `STRENGTH_HOVER`, set `mesh.scale` to `1 + 2*margin/three.size`, and pass the inverse as `uInvPlaneScale` uniform so the vertex-shader displacement stays pixel-exact. Clamp `uShift` to the same steady-hover maximum so entry transients cannot exceed the margin.

## Consequences
Tiny per-card zoom (~1% cutouts, ~1.5–5% scenes) trades off a small size increase for eliminating the transparent wedge at edges. Idle orbit and steady hover are visually unchanged; only the brief orbit-to-hover overshoot is capped. Edge-smooth LOD keys on `three.width` and UV-per-cell, unaffected by the scale.