---
kind: design
name: Replace concurrent shake/hop with a sequential shake-hop-gap held loop
source: session
category: adr
---

# Replace concurrent shake/hop with a sequential shake-hop-gap held loop

_Source: coding plans from commit period 400e2f9 → 6820890 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The previous loader ran shake and hop simultaneously, which made it hard to tune individual phases and gave an ambiguous visual rhythm.

## Decision drivers
- clear phase boundaries for tuning
- predictable rhythm controlled by gapS and pauseEvery
- minimal state-machine changes

## Considered options
- **Sequential sub-phases: shake (one burst), hop (one hop1+hop2), gap, then repeat** — pros: each knob maps to one phase, easy to dial in, keeps release/resettle path unchanged; cons: slightly more complex state machine inside the rAF loop
- **Keep concurrent animations but add separate toggles** — pros: less code change; cons: still hard to isolate effects of each parameter

## Decision
On grab, enter a held loop of three sub-phases: shake (one Balatro burst), hop (waiting card does exactly one hop1 then hop2), gap (both flat for gapS seconds), then back to shake. pauseEvery controls whether the outer roll cycle pauses at max before continuing.

## Consequences
Animation behavior becomes fully deterministic per cycle, making the preview sliders meaningful. Release still follows the existing resettle/z-order correction path. shakeAt still works but its pulse train stops after the first pulse once the sub-phase advances.