---
kind: design
name: Matting only for solid black/white backgrounds; opaque images get depth-only processing
source: session
category: adr
---

# Matting only for solid black/white backgrounds; opaque images get depth-only processing

_Source: coding plans from commit period 759ff02 → 7185be0 — records intent at planning time; the implementation may lag or differ._

## Context
The image pipeline was running Lucida background removal on every non-transparent image, including real scenic artwork like League of Legends splash art, which destroyed the original backgrounds. The policy needed to distinguish between cutout-style assets (solid black or white background) and genuine photographic/artwork backgrounds.

## Decision drivers
- preserve original artwork integrity
- only apply destructive matting when a clean cutout is intended
- still animate real-background images via depth

## Considered options
- **matting+depth for all non-transparent images** _(rejected)_ — pros: uniform treatment; cons: destroys real backgrounds (LoL splash art)
- **copy-as-is for opaque images** _(rejected)_ — pros: no processing cost; cons: real-background images would not animate at all
- **depth-only for opaque images** — pros: preserves original PNG dimensions and aspect ratio, still generates DA3 depth map for parallax animation; cons: no foreground/background separation

## Decision
Introduce a `depth-only` pipeline branch: solid-black/white backgrounds continue through `matting+depth`, while opaque images are copied as-is for the foreground and processed with DA3 using `alpha=None` to produce a full-scene depth map. The visualizer's combined parallax shader handles both card kinds uniformly.

## Consequences
report.json and manifest.json remain format-compatible (new decision string `depth-only`). LoL cards now retain original artwork and show gentle whole-scene parallax instead of being cut out. Dofus/PVZ paths are unaffected.