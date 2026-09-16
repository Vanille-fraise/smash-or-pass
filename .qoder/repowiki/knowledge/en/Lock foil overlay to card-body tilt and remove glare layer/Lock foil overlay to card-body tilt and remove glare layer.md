---
kind: design
name: Lock foil overlay to card-body tilt and remove glare layer
source: session
category: adr
---

# Lock foil overlay to card-body tilt and remove glare layer

_Source: coding plans from commit period 91cfd30 → 30332c6 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The swipe preview's holographic foil overlay (`.card__shine` + `.card__glare`) mounted by `FoilOverlay.tsx` was visually broken: darkening on hover, specular/texture sliding against the 3D tilt direction, and a white overexposing glare circle. The foil is driven each frame by `SwipeCard`'s tilt rAF loop and must stay locked to the shared card-body tilt rather than introducing an independent motion driver.

## Decision drivers
- keep production tilt params (`maxTilt`, `orbitAmp`) unchanged
- avoid adding new compositing layers or `preserve-3d` that would trap `color-dodge` blend
- minimize changes to vendored `src/styles/foil/*.css` for clean re-vendoring

## Considered options
- **Remove glare layer entirely** — pros: eliminates the white hotspot and per-foil colored radial hotspots; removes the `mix-blend-mode: overlay` darkening at hover settle; cons: loses one visual dimension of the original upstream design
- **Invert tilt-to-foil coupling (`fx = (1 - m.tilt.x) * 50`)** — pros: aligns specular/texture shift with our body rotation sign so textures ride toward the viewer instead of receding; cons: single sign flip; must be validated empirically
- **Clamp pointer band via `FOIL_POINTER_CLAMP` and scale `--pointer-from-center`** — pros: keeps hotspot on-card so `luminosity`/black-edge radials never fully wipe the foil at tilt extremes; reduces background translation for pattern-based foils like cosmos-holo; cons: tuning constants are preview-only and not exposed in the dev TuningPanel yet
- **Add independent foil motion driver** _(rejected)_ — pros: could decouple from shallow idle body tilt (~±1.7deg); cons: adds complexity and potential compositing issues; explicitly rejected in favor of locking to body tilt

## Decision
Remove the `.card__glare` element and its CSS selectors, invert the tilt-to-foil variable mapping so `--pointer-x/y` and related vars track the side tilting toward the viewer, and clamp the pointer range with `FOIL_POINTER_CLAMP` plus `FOIL_FROM_CENTER_SCALE` to keep effects alive across the full tilt sweep.

## Consequences
The foil stays a single `.card__shine` stacking context blending via `color-dodge` inside `.innerContent`; no new DOM layers or `preserve-3d` are introduced. Preview-only change — production `Deck.tsx` passes no `foil`, so this does not affect game cards. Future work can expose the new constants in the dev TuningPanel if needed.