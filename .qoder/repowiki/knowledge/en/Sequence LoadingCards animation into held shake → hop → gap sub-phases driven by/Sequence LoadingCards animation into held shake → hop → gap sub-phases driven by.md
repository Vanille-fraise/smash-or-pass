---
kind: design
name: Sequence LoadingCards animation into held shake → hop → gap sub-phases driven by a virtual-time clock
source: session
category: adr
---

# Sequence LoadingCards animation into held shake → hop → gap sub-phases driven by a virtual-time clock

_Source: coding plans from commit period a91c5e4 → 23ce7b4 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The loading cards previously ran independent shake-forever and hop-forever loops with no coordination, making it hard to tune feel or pause between cycles.

## Decision drivers
- tunable choreography
- live parameter changes mid-flight
- predictable cycle timing

## Considered options
- **Sequential state machine: shake burst → hop pair → gap → repeat, with virtual-time clock and easing picker** — pros: Single loop is easy to tune; speed slider scales time without jumping; `pauseEvery` controls rhythm; easing curve applies to both roll phases
- **Keep two independent forever-loops (shake + hop)** _(rejected)_ — pros: Simpler initial code; cons: No way to coordinate timing or insert gaps; live tuning can't rescale elapsed progress

## Decision
Replace the dual loops with a phase machine (`shake` → `hop` → `gap`) in `LoadingCards.tsx`. A virtual-time accumulator `vnow += dt * 1000 * speed` drives every timestamp so changing `speed` mid-animation scales time rather than rewinding. Roll easing becomes a selectable curve (Linear / Quadratic / Smooth out / Very smoothed out). `pauseEvery` gates entry into the hold phase at max roll.

## Consequences
A new `LoadingCardsTuning` prop exposes gap, speed, hop heights, vibration force, easing, and pause frequency, all merged over defaults and read from a ref each frame. The temporary preview page at `/en/preview/loading` hosts a control panel for these knobs; production loader uses defaults. Release/resettle paths remain unchanged.