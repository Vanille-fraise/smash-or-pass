---
kind: design
name: Production parallax driven by precomputed scalars on the top card only
source: session
category: adr
---

# Production parallax driven by precomputed scalars on the top card only

_Source: coding plans from commit period f7e22b2 → 00b6178 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The preview's WebGL parallax computed image stats on the client via `getImageData`, which hitches on older phones and is unnecessary since the server already computes identical scalars.

## Decision drivers
- mobile performance (no getImageData)
- single WebGL context per page
- visual parity between preview and production

## Considered options
- **Client-side stat computation per card** _(rejected)_ — pros: no server dependency for scalars; cons: getImageData blocks main thread, multiple WebGL contexts for stacked/preload cards, inconsistent with server pipeline
- **Precomputed scalars passed to a shared `ParallaxCanvas`** — pros: skips CPU-heavy histogram/mean work, renders only on the interactive top card, reuses Three scene logic from the preview; cons: requires plumbing new fields through the stack

## Decision
Extract the Three.js render core from `ParallaxSwipeCard.tsx` into `src/components/parallax/ParallaxCanvas.tsx` accepting `precomputed?: { stats, depthMin, depthRange }`. When present, skip `computeImageStats`/`computeDepthStats` and feed `deriveGradingUniforms` directly. `SwipeCard.tsx` renders this canvas in place of the flat `<Image>` only for the top card; stacked and preload cards remain flat to avoid multiple WebGL contexts. Production uses fixed `DEFAULT_MOTION_PARAMS` and `pbrNeutral` algorithm.

## Consequences
Mobile users get smooth parallax without `getImageData` stalls. The top card gains depth-displacement and color grading while all other swipe behaviors (drag, rotate, stamps, emoji, sound, grabOnly) are preserved. Future per-user style switching is scoped to this component.