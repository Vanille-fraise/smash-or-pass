---
kind: design
name: Render stacked cards as frozen graded ParallaxCanvas instances
source: session
category: adr
---

# Render stacked cards as frozen graded ParallaxCanvas instances

_Source: coding plans from commit period 5c36514 → 13a4587 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
During a swipe, the stacked (next) card rendered a flat `<Image>` while the promoted top card rendered a graded WebGL `ParallaxCanvas`, causing a color/depth pop at promotion. The fix requires the stacked card to show the same processed image at rest so only motion activates on promotion.

## Decision drivers
- eliminate visual jump on promotion
- keep interactive top card fully animated
- avoid rebuilding scenes per frame

## Considered options
- **Draw a single frozen frame of the graded surface on the stacked card (`frozen={true}`)** — pros: pixel-matches the promoted card at tilt≈0; no rAF, cheap; underlay `<img>` hides async build gap
- **Reuse the frozen instance as the new top card (reconciliation change)** _(rejected)_ — pros: zero-frame ungraded-to-graded settle; cons: requires stack/reconciliation changes beyond scope; deferred pending validation
- **Keep stacked card as flat `<Image>`** _(rejected)_ — pros: simplest code path; cons: visible color/depth pop on promotion

## Decision
Extract the WebGL draw into a stable `drawScene` callback, add a `frozen` prop to skip pointer tracking and rAF, and render the stacked `SwipeCard` with `frozen={true}` so it draws one graded frame at rest. Pass precomputed params from `Deck.tsx` so the frozen card matches the promoted card's grading scalars.

## Consequences
Two live WebGL contexts during a swipe (top animated + stacked frozen), relaxing the prior 'only one context ever live' invariant. Preload cards remain flat `<Image>`. On fast swipes there may still be a ~1 frame ungraded-to-graded settle until the promoted scene finishes building; reusing the frozen instance is reserved for later if visible.