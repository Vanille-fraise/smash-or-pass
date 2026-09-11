---
kind: design
name: Use cover-fit for parallax canvas and fallback image
source: session
category: adr
---

# Use cover-fit for parallax canvas and fallback image

_Source: coding plans from commit period 418d981 → d36ae45 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
Landscape artwork was letterboxed inside the 3:4 card because `.canvas` and `.fallbackImage` used contain-fit (`object-fit: contain` / max-width/height constraints), while the legacy flat `<Image>` used `object-cover`. This made parallax look inconsistent with the rest of the UI.

## Decision drivers
- visual consistency with existing flat card rendering
- no letterboxing for landscape art

## Considered options
- **Switch `.canvas` and `.fallbackImage` to `object-fit: cover`** — pros: fills the rounded 3:4 card like the flat image; works via `object-fit` on `<canvas>` in modern browsers; shared by prod and preview; cons: background-only cutout subjects will zoom to fill and lose their floating look; Balatro `subjectShadow` behind the full-bleed canvas is largely hidden
- **Keep contain-fit for non-scene cards and cover only for scene** _(rejected)_ — pros: preserves floating subject look for cutouts; cons: more complex CSS branching; still leaves some inconsistency across kinds

## Decision
Replace contain-fit with `object-fit: cover` on both `.canvas` and `.fallbackImage`, accepting that everything fills the card uniformly.

## Consequences
All card kinds now fill the 3:4 card without letterboxing. Background-only cutout subjects are cropped to fit, and their `subjectShadow` behind the canvas is mostly hidden — an accepted trade-off for visual uniformity.