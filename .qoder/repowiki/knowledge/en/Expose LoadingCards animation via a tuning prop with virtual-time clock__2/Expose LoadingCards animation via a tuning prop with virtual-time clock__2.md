---
kind: design
name: Expose LoadingCards animation via a tuning prop with virtual-time clock
source: session
category: adr
---

# Expose LoadingCards animation via a tuning prop with virtual-time clock

_Source: coding plans from commit period 6820890 → bcccec5 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The loading card animation needed to be fine-tunable (speed, hop heights, shake force, easing, pause cadence) without restarting the rAF loop or duplicating logic across Deck and PreviewDeck.

## Decision drivers
- live parameter tweaking during animation
- single source of truth for defaults
- no effect restart on slider change

## Considered options
- **Tuning prop merged into a ref read every frame** — pros: sliders update live; no re-render of animation state machine; defaults stay encapsulated in component; cons: ref must be kept in sync with props each render
- **Global config object or context** — pros: shared across components; cons: adds indirection; harder to override per instance; not needed since only one loader exists
- **Restarting the rAF loop on param change** — pros: simpler state reset; cons: jumps animation mid-flight; bad UX for tuning

## Decision
Add a `LoadingCardsTuning` prop that merges over `DEFAULT_TUNING`, stored in a ref and sampled every frame by the rAF loop. A virtual-time accumulator (`vnow += dt * 1000 * speed`) replaces wall-clock timestamps so the speed multiplier scales time rather than jumping progress.

## Consequences
All animation parameters become adjustable at runtime from the preview panel while keeping production behavior unchanged via defaults. The rAF loop stays single-source; any new parameter can be added by extending the tuning type and reading it from the ref.