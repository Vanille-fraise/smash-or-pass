---
kind: design
name: Replace per-card brightness/grading UI with a curated color-algorithm dropdown
source: session
category: adr
---

# Replace per-card brightness/grading UI with a curated color-algorithm dropdown

_Source: coding plans from commit period a91c5e4 → 23ce7b4 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The preview swipe card previously exposed four brightness radios and four grading checkboxes, each baking fixed parameters into the shader. This made it hard to compare tone-mapping strategies and forced users to guess good settings.

## Decision drivers
- per-image adaptivity
- comparability across algorithms
- simpler UI surface

## Considered options
- **Curated algorithm dropdown (original, linear, autoTone, autoLevels, grayWorld, reinhard, aces, uncharted2, agx, pbrNeutral)** — pros: Each entry is adaptive from pixel stats; one control replaces nine knobs; default `original` gives author-faithful baseline
- **Keep existing brightness + grading checkboxes** _(rejected)_ — pros: Familiar to current users; cons: Bakes single values per image; no true tone-mapper comparison; UI clutter

## Decision
Introduce a `ColorAlgorithm` union type and a native `<select>` in the Tuning panel. All algorithms compute per-card statistics (histogram, channel means, log-average luminance) once via `computeImageStats`, then `deriveGradingUniforms` feeds a single `uAlgorithm` branch in the fragment shader. `linear` keeps the old dark look; `original` is identity sRGB→linear→sRGB.

## Consequences
Shadow guard, Max entropy, and the standalone Filmic checkbox were dropped as superseded by named curves. The CPU analysis pass now collects histogram + means + log-sum per frame, adding a small overhead but enabling all adaptive algorithms uniformly. Shader compilation grows with ten GLSL branches but stays single-pass.