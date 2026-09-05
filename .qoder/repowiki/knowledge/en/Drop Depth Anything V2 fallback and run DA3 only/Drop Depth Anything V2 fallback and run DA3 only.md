---
kind: design
name: Drop Depth Anything V2 fallback and run DA3 only
source: session
category: adr
---

# Drop Depth Anything V2 fallback and run DA3 only

_Source: coding plans from commit period a68d261 → 3bc0e85 — records intent at planning time; the implementation may lag or differ._

## Context
The pipeline previously supported both Depth Anything V2 (DA2) and DA3, with a try/fallback that cloned DA2 sources if DA3 failed. The DA3 path now runs reliably on macOS via cloned sources + shims, making the DA2 code dead weight.

## Decision drivers
- codebase simplicity
- eliminating unused fallback logic
- reducing dependency surface

## Considered options
- **Keep DA2 fallback for robustness** _(rejected)_ — pros: graceful degradation if DA3 fails; cons: dead code, extra install deps (opencv-python-headless), clone management, confusing error paths
- **DA3-only path** — pros: single model to maintain, simpler setup.sh, errors propagate cleanly as per-image status in report.json

## Decision
Remove the `DA2Depth` class, `_ensure_da2_sources()`, and the try/fallback in `load_depth_model()`; `pipeline.py` now directly instantiates `DA3Depth(device)` and lets errors bubble up to the per-image error reporting already in place.

## Consequences
Setup script no longer installs `opencv-python-headless`; any DA3 failure surfaces as an error status per image rather than silently falling back. If DA3 support breaks again there is no automatic recovery — it must be fixed at the source.