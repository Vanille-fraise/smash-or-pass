---
kind: design
name: Replay LoadingCards as a sequential shake→hop→gap state machine with live tuning
source: session
category: adr
---

# Replay LoadingCards as a sequential shake→hop→gap state machine with live tuning

_Source: coding plans from commit period bfb913c → 32bf221 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The loading animation was two overlapping infinite loops (shake forever + hop forever), making it hard to tune timing and feel. A preview page was needed to iterate on parameters without rebuilding.

## Decision drivers
- tunable animation feel
- predictable phase ordering
- live parameter changes without restarting animations

## Considered options
- **Single rAF-driven state machine with sub-phases shake → hop → gap, driven by a virtual-time clock** — pros: clear choreography; speed multiplier scales time uniformly; sliders take effect mid-flight via ref-based tuning read every frame; cons: more complex state transitions than two independent loops
- **Keep two parallel loops and add global speed/gap knobs** _(rejected)_ — pros: minimal change; cons: no way to sequence events or pause between cycles; harder to tune perceived rhythm
- **Easing picker limited to four named curves (linear, quadratic, smoothOut, verySmoothOut)** — pros: simple UI; covers the design space observed during tuning; cons: no arbitrary curve input

## Decision
Replaced the dual-loop animation in `LoadingCards.tsx` with a single state machine whose grab cycle iterates through sub-phases `shake` (one Balatro burst), `hop` (single hop1+hop2 pair), then `gapS` seconds of stillness before looping. All timestamps advance via `vnow += dt * 1000 * speed` so a `speed` slider scales time mid-flight. A `RollEasing` enum selects one of four built-in easing curves driving roll phases. A `pauseEvery` counter optionally inserts a hold at max roll. A dedicated preview page (`/en/preview/loading/page.tsx`) exposes all tuning values as sliders/pickers bound to a ref that the rAF loop reads every frame.

## Consequences
Animation feel becomes fully tunable from the preview page with no restarts. Production loader keeps `DEFAULT_TUNING` and is unaffected. The state machine centralizes timing logic, making future tweaks easier but requiring careful handling of release/resettle paths.