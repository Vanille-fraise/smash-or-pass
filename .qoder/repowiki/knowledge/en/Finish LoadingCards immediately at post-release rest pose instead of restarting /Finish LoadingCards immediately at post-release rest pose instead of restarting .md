---
kind: design
name: Finish LoadingCards immediately at post-release rest pose instead of restarting a roll
source: session
category: adr
---

# Finish LoadingCards immediately at post-release rest pose instead of restarting a roll

_Source: coding plans from commit period e1b6988 → 355e811 — records intent at planning time; the implementation may lag or differ._

## Context
When a card is released after loading finished, resumeRolling always started a brand-new ~1400ms roll cycle before revealing content, even though the cards were already eased back to the exact flat rest pose used by the other finish checkpoints.

## Decision drivers
- minimize perceived wait time on release
- reuse existing tryFinish checkpoint logic
- preserve grab/resettle motion exactly

## Considered options
- **Always complete a full roll after release** _(rejected)_ — pros: consistent animation regardless of timing; cons: adds ~1400ms unnecessary delay when cards are already home
- **Check tryFinish at resumeRolling and stop the tick if handed off** — pros: finishes instantly at the natural rest pose, zero extra frames, preserves held-card behavior and blockModeActive path; cons: slightly relaxes the 'always one full roll' rule for the grab case only

## Decision
In LoadingCards.tsx, resumeRolling now calls tryFinish() before applyCycleStart; if it returns true the tick stops early and the final occlusion pass is applied once. This makes the post-release pose a fourth finish point alongside pause, end-of-block, and end-of-return-roll.

## Consequences
Released cards that have finished loading fade out immediately without an extra roll ramp. All other paths (ungrabbed loads, mid-roll finishes) continue unchanged. Grabbing during resettle still defers handoff until release.