---
kind: design
name: Use a standalone HTML Canvas visualizer with strip-based parallax for depth-map preview
source: session
category: adr
---

# Use a standalone HTML Canvas visualizer with strip-based parallax for depth-map preview

_Source: coding plans from commit period a68d261 → 3bc0e85 — records intent at planning time; the implementation may lag or differ._

## Context
After processing cards through the pipeline there was no way to inspect the generated foregrounds and depth maps together. A quick local tool is needed to judge output quality before integrating into the app's deck animation.

## Decision drivers
- zero-dependency local preview
- fast iteration without build step
- ability to toggle raw depth maps

## Considered options
- **WebGL DIBR / full 3D renderer** _(rejected)_ — pros: physically accurate disocclusion; cons: complexity, GPU dependencies, overkill for quality judgment
- **Strip-based Canvas 2D parallax** — pros: vanilla JS + Canvas, no build step, splits fg into ~120 columns offset by depth, near pixels painted last so they occlude far ones

## Decision
Create a self-contained `local-work/parallax/index.html` that reads a generated `manifest.json`, renders each card's foreground PNG with vertical-strip displacement driven by the paired depth map, and layers Balatro-style idle sway, pointer-driven tilt, and spring-damped easing. Cards without depth maps fall back to rigid-layer offset. A depth-map view toggle shows the raw PNG for quality inspection.

## Consequences
The visualizer lives under `local-work/` (gitignored) and is not shipped with the app; it serves purely as a pre-integration quality gate. Strip-based parallax approximates true DIBR but is sufficient for judging depth-map fidelity.