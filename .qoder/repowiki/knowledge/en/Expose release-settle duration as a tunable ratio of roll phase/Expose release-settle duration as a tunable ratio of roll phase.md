---
kind: design
name: Expose release-settle duration as a tunable ratio of roll phase
source: session
category: adr
---

# Expose release-settle duration as a tunable ratio of roll phase

_Source: coding plans from commit period 5c36514 → 13a4587 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The card's release settle (drop-to-home) was hard-coded to 0.7× the roll half-phase, while the grab-side settle used 1.0×, creating an asymmetry in feel. A knob is needed so designers can match the dropout leg to the roll's return speed or dial it faster/slower without touching easing curves.

## Decision drivers
- tunable feel for release settle
- keep decay curve identical to roll's mirrored easeOutCubic
- no production default change

## Considered options
- **Add `resettleRatio` field to `LoadingCardsTuning` with default 0.7** — pros: keeps production behaviour byte-for-byte; slider exposes the existing 0.7–1.5 range; clamp and floor/ceiling stay unchanged
- **Change the decay curve itself to match grab settle** _(rejected)_ — pros: symmetric timing; cons: breaks the already-verified `(1-t)³` shape that makes the cube root of offset linear; not authorized

## Decision
Add a `resettleRatio: number` tuning field (default 0.7) that scales the release-settle duration by `ROLL_PHASE_MS * (maxAng/maxRollDeg)` instead of the previous bare 700 ms cap, and expose it via a slider on `/en/preview/loading`. The decay curve stays `1 - easeOutCubic(t)` and the grab-side settle remains at 1.0×.

## Consequences
Designers can now tune release settle from 0.2× to 1.5× of the roll half-phase; values above ~1.0 hit the existing 700 ms ceiling for large swings. No persistence — defaults must be hand-edited into `DEFAULT_RESETTLE_RATIO`. Production is unchanged because no caller overrides the field.