---
kind: design
name: Combined rigid float + depth-proportional parallax in the vertex shader
source: session
category: adr
---

# Combined rigid float + depth-proportional parallax in the vertex shader

_Source: coding plans from commit period 759ff02 → 7185be0 — records intent at planning time; the implementation may lag or differ._

## Context
The previous depth-proportional shift anchored far pixels, making cutouts feel stuck to the card body rather than floating over it. A purely rigid float would lose the internal depth differential that gives the parallax its sense of depth.

## Decision drivers
- restore the familiar floating-over-card feel
- keep depth-differential motion for near vs far parts
- single shader path for both cutout and real-background cards

## Considered options
- **rigid float only** _(rejected)_ — pros: simple, restores the floating feel; cons: loses internal depth differential
- **depth-proportional only** _(rejected)_ — pros: shows near/far motion; cons: far pixels anchor to the card, breaking the float illusion
- **combined float base + depth offset** — pros: whole layer drifts while near parts move more than far parts; works for both alpha-masked cutouts and full-alpha scenes; cons: requires tuning the float base uniform

## Decision
Add a rigid float base (`uFloatBase = 0.45`) added to the depth term so displacement becomes `shift * (floatBase + d)`. Far pixels move at ~45% of pointer shift, near pixels up to ~145%, giving both a floating-over-card feel and internal depth differential in one shader path.

## Consequences
A single GLSL path covers both matting cutouts (alpha-masked depth) and real-background images (alpha=1, whole-scene depth). PVZ rigid no-depth path remains unchanged. Visual output matches the previous version's feel while preserving depth nuance.