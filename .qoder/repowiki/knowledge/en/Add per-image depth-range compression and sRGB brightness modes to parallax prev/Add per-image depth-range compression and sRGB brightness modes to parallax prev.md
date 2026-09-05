---
kind: design
name: Add per-image depth-range compression and sRGB brightness modes to parallax preview
source: session
category: adr
---

# Add per-image depth-range compression and sRGB brightness modes to parallax preview

_Source: coding plans from commit period bfb913c → 32bf221 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
Parallax swipe cards on strong-depth images (scene cards) exhibited excessive internal parallax, and the foreground texture's sRGB tag produced a dim look compared to the original image. The preview needed controls to tune both effects without changing production behavior.

## Decision drivers
- preserve visual fidelity of scene cards
- match original image brightness in preview
- keep production defaults unchanged

## Considered options
- **Per-image depth stats + uDepthMin/uDepthScale uniforms with maxDepth threshold** — pros: only compresses near-far range when it exceeds a configurable limit; float base unaffected; zero runtime cost at default maxDepth=1; cons: requires computeDepthStats pass over each image
- **Global uniform scaling for all images** _(rejected)_ — pros: simpler shader code; cons: would alter normal-looking images too
- **BrightnessMode: current / noTag / encode / both** — pros: gives explicit control over sRGB tagging and optional colorspace re-encode via `#include <colorspace_fragment>`; cons: adds branching in the fragment shader

## Decision
Added `maxDepth` to `MotionParams`/`DEFAULT_MOTION_PARAMS` and per-image `computeDepthStats` feeding `uDepthMin`/`uDepthScale` uniforms that linearly compress the depth range only when it exceeds `params.maxDepth`. Added a `BrightnessMode` prop (`current`, `noTag`, `encode`, `both`) controlling the fg texture sRGB tag and an optional output re-encode through `#include <colorspace_fragment>`. Exposed both as Tuning panel controls on `/en/preview/swipe` with sensible defaults that leave production behavior untouched.

## Consequences
Preview users can dial back parallax on deep scene cards and match original brightness by toggling sRGB handling. Production remains identical because `maxDepth` defaults to 1 (off). The extra per-image stats computation is negligible for the small preview set.