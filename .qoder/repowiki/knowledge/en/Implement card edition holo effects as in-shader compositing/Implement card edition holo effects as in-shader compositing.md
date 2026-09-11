---
kind: design
name: Implement card edition holo effects as in-shader compositing
source: session
category: adr
---

# Implement card edition holo effects as in-shader compositing

_Source: coding plans from commit period 40a7296 → cbc27ff — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
Cards needed a foil/holographic finish that reacts to tilt and depth without degrading performance or requiring extra render passes. The existing Three.js ShaderMaterial already drives the parallax surface, so any new effect had to fit within it.

## Decision drivers
- zero additional draw calls / textures for phone safety
- foil must ride the 3D-displaced mesh naturally
- no visual regression when no edition is selected
- easy to add future editions via enum + branch

## Considered options
- **Separate render target pass with post-processing** _(rejected)_ — pros: clean separation of concerns; can reuse same shader across cards; cons: extra framebuffer, extra draw call, more memory bandwidth; breaks identity baseline for no-edition cards
- **Per-pixel procedural holo inside the fragment shader** — pros: single draw call, no extra textures, depth-aware via vDepth, cheap math only; cons: shader grows with each edition; limited by GPU fragment cost

## Decision
Add an `uEdition` uniform and an `applyEdition` branch inside the existing fragment shader in `parallaxCore.ts`. Two built-in editions (`circleHolo`, `fireworkHolo`) are implemented as procedural patterns driven by `vDepth`, `uTilt`, and `uTime`; `uEdition == 0` skips the block entirely so production stays pixel-identical. A `handoffSignature` deliberately excludes edition/holoParams so promoted stacked instances adopt the scene without rebuilds.

## Consequences
Adding a new edition costs one enum entry plus one shader branch — cheap but increases fragment complexity. Holo is always masked by surface alpha, so cutout artwork keeps its transparency. Per-card edition data will later plug into the same `edition` prop once the database schema arrives.