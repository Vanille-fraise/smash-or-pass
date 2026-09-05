---
kind: design
name: Replace concurrent shake/hop with a sequential shake → hop → gap sub-phase loop
source: session
category: adr
---

# Replace concurrent shake/hop with a sequential shake → hop → gap sub-phase loop

_Source: coding plans from commit period 6820890 → bcccec5 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The previous loader ran shake and hop concurrently, making it hard to dial individual phases and producing overlapping motion that felt noisy.

## Decision drivers
- clear phase boundaries for tuning
- predictable timing per sub-phase
- reusable cycle count for pause cadence

## Considered options
- **Sequential sub-phases (shake → hop → gap) looping until release** — pros: each knob controls one visible action; cycle counting enables `pauseEvery`; simpler to reason about timing; cons: slightly more state transitions in the rAF loop
- **Keep concurrent shake + hop but add separate sliders** — pros: minimal code change; cons: overlapping animations remain hard to tune; no natural place for pause cadence
- **State machine driven by external events instead of rAF** — pros: clean separation; cons: adds event bus complexity for a single visual component

## Decision
Restructure the held state into three ordered sub-phases: `shake` (one Balatro burst), `hop` (exactly one hop1+hop2 sequence), then `gap` (both cards flat). After gap the loop returns to shake until release. Cycle counting is used to gate entry into the hold phase based on `pauseEvery`.

## Consequences
Animation feel becomes deterministic per cycle; `pauseEvery` counts roll cycles including those resumed after release. The `shakeAt` trigger still works but its pulse train stops once the sub-phase advances. Release path (resettle, z-order correction) is unchanged.