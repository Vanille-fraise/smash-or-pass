---
kind: design
name: Expose brightness modes and max-depth compression in the swipe preview tool
source: session
category: adr
---

# Expose brightness modes and max-depth compression in the swipe preview tool

_Source: coding plans from commit period 8dc8220 → bfb913c — records intent at planning time; the implementation may lag or differ._

## Context
The `/preview/swipe` visualizer lacked controls to diagnose sRGB color-space handling and depth-map intensity, making it hard to validate shader behavior across different image pipelines.

## Decision drivers
- debuggability of parallax rendering
- non-invasive test-only changes (no production code touched)

## Considered options
- **Shader-level toggles only** _(rejected)_ — pros: purely GPU-side; cons: harder to combine with per-image range analysis
- **Per-image CPU pre-compression plus shader mode radio** — pros: isolates sRGB tag vs output encoding issues; lets operators tame extreme depth maps without changing base values; cons: adds per-frame uniform updates

## Decision
Add a `brightnessMode` radio (`current | noTag | encode | both`) to `ParallaxSwipeCard` that switches texture colorSpace and optionally appends `<colorspace_fragment>` to the fragment shader, and a `maxDepth` slider that linearly compresses per-image depth ranges before the vertex shader reads them. Both live only in the `/preview/swipe` tuning panel with defaults that reproduce today's behavior.

## Consequences
Developers can isolate whether artifacts come from missing sRGB tags, output re-encoding, or overly aggressive depth maps. No production code, DB, or standalone visualizer is affected.