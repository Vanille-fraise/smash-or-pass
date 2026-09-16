---
kind: design
name: Replace per-shape hue with a global rainbow field and deterministic micro-relief textures
source: session
category: adr
---

# Replace per-shape hue with a global rainbow field and deterministic micro-relief textures

_Source: coding plans from commit period cbc27ff → 3158bde — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
Round-2 holo feedback required that intersecting ring/burst shapes share one continuous color at crossings, that tilt-driven color sweep be stronger, that ring borders be sharp (no halo), and that the random sparkle texture be replaced by a subtle, selectable topographic relief that adds to depth variation.

## Decision drivers
- visual coherence of overlapping foil shapes
- strong tilt-reactive color sweep
- sharp ring edges matching reference art
- deterministic, tunable relief without extra textures

## Considered options
- **Per-ring per-ring hue + random sparkle texture** _(rejected)_ — pros: simple per-shade coloring; cons: overlapping rings clash in color; random sparkle looks noisy; no coherent tilt sweep
- **Global `holoHueField` over face + selectable heightfield (perlin/simplex/fbm/ridged/voronoi)** — pros: single hue evaluation point guarantees consistent color at intersections; relief is deterministic and tilts like real micro-bump; all five algorithms exposed via one uniform switch; cons: adds several GLSL noise functions and uniforms; requires careful parameter defaults to keep relief subtle

## Decision
Introduce a single `holoHueField(uv, rc, depthTerm)` evaluated once per pixel so any overlapping circle or firework mask inherits the same hue; replace `uHoloSparkle` with `uTexture`+`uHoloTexture` driving a `holoHeight` dispatcher over classic Perlin, Simplex, FBM, ridged multifractal, and Voronoi cells. Ring borders are sharpened via near-step `smoothstep`, wobble is periodic in angle to avoid seams, and tilt weight on `rc` is raised to make the color sweep visibly stronger.

## Consequences
No-edition pixels (`uEdition == 0`) remain untouched; production `Deck.tsx` is not modified — the new dropdowns live only in preview components. The shader gains ~15 new uniforms but stays inside the existing single-pass `ShaderMaterial`. Relief strength is dial-able so it can stay 'very slight' without changing the algorithm.