---
kind: design
name: Replace sparse firework holo with a tiled cellular starburst field
source: session
category: adr
---

# Replace sparse firework holo with a tiled cellular starburst field

_Source: coding plans from commit period 3158bde → a05f6d5 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The existing `fireworkHolo` shader produced only five isolated bursts with radial falloff, leaving most of the card face without foil and rendering sine spokes as a smooth moiré mesh. The target reference foils show an edge-to-edge packed field of multi-scale starbursts with crystalline shards, per-burst iridescence, glitter, and a silvery metallic base.

## Decision drivers
- full-face coverage (no empty regions)
- phone-safe GPU performance (no neighbor-search loops)
- visual fidelity to reference Pokemon celebration foils
- live-tunable parameters via the tuning panel

## Considered options
- **Cellular tiled starburst field (chosen)** — pros: constant-time per-pixel evaluation (~2 cell lookups + hash), seamless tiling via fixed cell centers, full coverage by extending envelope to tile edges, easy live tuning through named constants; cons: requires replacing all `uFw*` uniforms and parameter model
- **Keep current sparse burst shader** — pros: minimal code change; cons: does not match references; leaves large areas without foil; reads as moiré rather than crystalline needles
- **Neighbour-based Voronoi-style cells** — pros: organic cell shapes; cons: requires per-pixel neighbour search — too expensive on mobile GPUs

## Decision
Rewrite `fireworkHolo()` in `parallaxCore.ts` to partition aspect-corrected UVs into a jitter-free tiled grid at `density`, add a second octave at `density * fineScale`, and compute per-cell needle fields (`sin(ang*spokes+phase)` raised to `spokeSharp`) modulated by a core glow plus exponential falloff so needles reach tile edges. Break needles into shards via per-spoke/radial hash, overlay a thresholded high-frequency glitter grain, and colour with a global `holoRainbow` sweep mixed with per-cell hue jitter over a silver `metalBase`. Replace the old `uFw*` uniform block with the new constant set and keep everything outside `fireworkHolo` unchanged.

## Consequences
Production renders are unaffected because the `uEdition == 0` early-out stays bit-identical. The new `FireworkHoloParams` (density, fineScale, fineMix, spokes, spokeSharp, core, falloff, shard, glitter, hueJitter, silverMix, metalBase) become the single persisted source of truth, wired through `ParallaxCanvas` → `SwipeCard` → `PreviewDeck` and exposed via the tuning-panel registry under a 'Firework holo' section with `FIREWORK_TAG`. Live preview now updates uniforms every frame instead of once at init.