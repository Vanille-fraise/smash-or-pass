---
kind: design
name: Upload foreground PNG for scene/transparent cards and render them as cover-fit
source: session
category: adr
---

# Upload foreground PNG for scene/transparent cards and render them as cover-fit

_Source: coding plans from commit period d36ae45 → 5f91ad1 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
`process_item` only uploaded an R2 foreground for `cutout` cards; `scene` and `transparent` left `foreground_url = None`. The client then fell back to the external `imageURL` (no CORS), which failed with `crossOrigin="anonymous"`, disabling WebGL parallax. Additionally, the parallax `<canvas>` used contain-fit while the flat image used `object-cover`, so landscape art letterboxed inside the 3:4 card.

## Decision drivers
- enable parallax on background-bearing cards
- match visual layout of flat image
- avoid expensive GPU re-run for existing cards

## Considered options
- **Re-run GPU pipeline for all cards to regenerate foregrounds** — pros: consistent pipeline path; cons: expensive GPU cost; unnecessary since original assets are still available
- **CPU-only backfill script fetching originals and uploading to R2** — pros: free R2 egress/ingress; fast; resumable; no GPU needed; cons: bypasses GPU transforms; relies on `originalUrl` being reachable
- **Keep contain-fit for non-scene cards** — pros: preserves floating look for cutouts; cons: inconsistent with user decision that everything fills the card
- **Switch `.canvas` / `.fallbackImage` to `object-fit: cover`** — pros: matches existing flat `<Image>` behavior; crops overflow to rounded 3:4 card via `overflow-hidden`; cons: subject shadows behind cutout subjects may be partially cropped

## Decision
Mirror the cutout branch's foreground upload in the `transparent` and `scene` branches of `process_item`, and run a local `scripts/foreground-backfill.ts` to backfill missing `foregroundUrl` rows by fetching `originalUrl` server-side and PUTting bytes to R2. Change `ParallaxCanvas.module.css` so `.canvas` and `.fallbackImage` use `width:100%; height:100%; object-fit:cover`, matching the flat image’s cover fit.

## Consequences
Scene/transparent cards now carry an R2 foreground and animate depth parallax; existing cards are fixed without a GPU rerun. Per-image GPU runtime increases slightly due to the second upload, but the watchdog budget still has headroom. Cover-fit means cutout subjects will zoom to fill and their Balatro `subjectShadow` may be partially cropped — an accepted trade-off.