---
kind: design
name: Expose LoadingCards animation via a tuning prop with virtual-time clock
source: session
category: adr
---

# Expose LoadingCards animation via a tuning prop with virtual-time clock

_Source: coding plans from commit period 400e2f9 → 6820890 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The loading card animation in src/components/LoadingCards.tsx needed to be visually tuned (shake force, hop heights, roll easing, pause cadence) without rebuilding or editing code. The component also had to support live parameter changes mid-animation.

## Decision drivers
- visual tunability of the loader feel
- live slider updates without re-rendering the rAF loop
- isolating defaults so Deck and PreviewDeck stay unchanged

## Considered options
- **Tuning object merged into a ref and read per frame** — pros: single source of truth, zero effect restarts on slider change, clean default overrides; cons: adds a new public prop surface that callers must pass
- **Per-property state with useEffect to restart animations** — pros: simpler mental model; cons: restarting rAF loops on every tweak is jarring and expensive
- **Global config or CSS variables for animation params** — pros: no React state; cons: hard to scope per instance, no per-frame access

## Decision
Add a LoadingCardsTuning prop (gapS, speed, hop1Ratio, hop2Ratio, shakeRotDeg, shakeScaleAmt, rollEasing, pauseEvery) that merges over DEFAULT_TUNING; values are kept in a ref updated each render and read every frame by the rAF loop, giving live-tunable parameters without restarting animations.

## Consequences
Callers can override any subset of tuning; production uses defaults while the preview page drives sliders. The virtual-time clock (vnow += dt * 1000 * speed) means changing speed mid-flight scales time rather than jumping progress. Roll easing is now one of four named curves instead of a fixed cubic.