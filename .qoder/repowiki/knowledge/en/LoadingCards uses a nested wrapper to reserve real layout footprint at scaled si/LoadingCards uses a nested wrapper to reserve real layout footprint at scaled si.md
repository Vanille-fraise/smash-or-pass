---
kind: design
name: LoadingCards uses a nested wrapper to reserve real layout footprint at scaled size
source: session
category: adr
---

# LoadingCards uses a nested wrapper to reserve real layout footprint at scaled size

_Source: coding plans from commit period 23ce7b4 → bcbeb34 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
`LoadingCards` shrank the inner container via `transform: scale(0.3)`, which visually reduced the cards but left the DOM box at full width, creating dead space that misaligned the 'Loading' title and other hosts. CSS `zoom` was already rejected because it broke grabbing, and plain layout width was rejected because it pinned the fixed `rounded-xl` radius so corners stopped scaling.

## Decision drivers
- correct layout footprint
- preserve proportional corners and grab behavior
- no extra dependencies

## Considered options
- **CSS zoom** _(rejected)_ — pros: simple property; cons: broke pointer/grab handling
- **Plain layout width change** _(rejected)_ — pros: true sizing; cons: fixed `rounded-xl` radius stops scaling; corners look wrong
- **Nested outer/inner divs with inverse widths and transform scale** — pros: outer reserves `scale × parent` footprint centered by `mx-auto`; inner renders at full parent geometry then scales down with `transform-origin: 0 0`, keeping `cardWidth` and contact angles identical; cons: extra DOM node, two inline width updates per frame when scale changes

## Decision
Wrap the existing `.container` in an `.outer` div whose width is `scale * 100%` of the parent; the inner `.container` is sized to `(100/scale)%` and transformed with `scale(scale)` from top-left. Both refs are measured once before `updateSize()` so the animation math sees the same geometry as before.

## Consequences
Layout now reserves the true visual footprint, fixing the 'Loading' title alignment without changing any animation math or corner radii. The trade-off is one extra DOM node and an `appliedScale` guard to avoid redundant style writes when the tuning scale hasn't changed.