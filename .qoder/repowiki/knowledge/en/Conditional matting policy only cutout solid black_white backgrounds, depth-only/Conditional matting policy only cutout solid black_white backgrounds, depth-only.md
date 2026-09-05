---
kind: design
name: 'Conditional matting policy: only cutout solid black/white backgrounds, depth-only for real scenes'
source: session
category: adr
---

# Conditional matting policy: only cutout solid black/white backgrounds, depth-only for real scenes

_Source: coding plans from commit period 5f9b57b → 759ff02 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The image pipeline was running Lucida background removal on every non-transparent image, including genuine scenic artwork like League of Legends splash art, which destroyed the original images. The policy needed to distinguish between intentional transparent/cutout assets and real photographs/artwork.

## Decision drivers
- preserve original artwork integrity
- avoid destructive processing on real backgrounds
- still enable parallax animation via depth maps

## Considered options
- **Matting+depth for all non-transparent images** _(rejected)_ — pros: consistent output format (cutout subject); cons: destroys real scenic backgrounds; produces unwanted cutouts of LoL splash art
- **Copy-as-is for all opaque images** _(rejected)_ — pros: zero processing cost, no risk of damage; cons: no parallax animation possible for real-scene cards
- **Depth-only for opaque images (chosen)** — pros: preserves original artwork intact with original dimensions/aspect; still generates DA3 depth map so whole scene animates with gentle full-image parallax; single shader path works for both card types; cons: slightly more complex pipeline branch; requires visualizer to handle alpha=1 depth maps

## Decision
Branch `process_image` in `scripts/image-pipeline/pipeline.py` now routes `solid-black-bg` / `solid-white-bg` through `matting+depth` (Lucida cutout + trim) and newly classifies `opaque` images as `depth-only`: copy original PNG unchanged and generate a full-image depth map with `alpha=None`. The visualizer's vertex shader uses a combined displacement `uShift * (uFloatBase + d)` so both card kinds animate from one code path.

## Consequences
LoL splash art and similar real-background cards retain their original aspect ratio and are not cut out, while still receiving subtle whole-scene parallax. Dofus-style cutout cards keep the existing rigid float over the card body plus internal depth differential. The manifest/report gain a new `decision: "depth-only"` value but no schema change is required.