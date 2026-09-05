---
kind: design
name: Adopt per-image adaptive color algorithms for swipe preview
source: session
category: adr
---

# Adopt per-image adaptive color algorithms for swipe preview

_Source: coding plans from commit period 23ce7b4 → bcbeb34 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The swipe preview previously used a flat set of brightness radios and grading checkboxes that applied the same baked values to every card. This produced inconsistent results across cards with different lighting and required manual tweaking.

## Decision drivers
- per-card adaptivity
- standardized curve library
- simpler UI (single dropdown)
- correct sRGB re-encode

## Considered options
- **Flat brightness + grading knobs** _(rejected)_ — pros: familiar controls, fine-grained per-user tweaking; cons: baked values don't adapt to each image; many overlapping options; no consistent baseline
- **Curated adaptive algorithm dropdown** — pros: one proven curve per entry, statistics computed from each card's pixels (histogram, channel means, log-average), single control surface; cons: less granular user control than sliders; shader must branch on algorithm id

## Decision
Replace `brightnessMode`/`grading` props with a single `colorAlgorithm: ColorAlgorithm` union (original, linear, autoTone, autoLevels, grayWorld, reinhard, aces, uncharted2, agx, pbrNeutral). A one-pass CPU histogram (`computeImageStats`) feeds `deriveGradingUniforms`, which drives a rebuilt fragment shader with a `uAlgorithm` switch and per-curve GLSL implementations; textures are always sRGB-tagged and output is re-encoded except for the `linear` path.

## Consequences
UI shrinks to one `<select>` in the Tuning panel; default is `original` so the vanilla card remains the reference. Adding a new algorithm requires extending the union, the stats pass, the uniform struct, and the shader branch — but all entries share the same adaptive pipeline. The old `ColorGrading` type and radio/checkbox UI are removed.