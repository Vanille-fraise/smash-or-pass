---
kind: design
name: Use a code-driven rolling-cards animation for deck loading states
source: session
category: adr
---

# Use a code-driven rolling-cards animation for deck loading states

_Source: coding plans from commit period 2b73e47 → 3862854 — records intent at planning time; the implementation may lag or differ._

## Context
The deck and preview-deck card-loading empty states previously used a spinning CD emoji (`animate-spin text-4xl`) as a placeholder. The team wanted a more thematic, reusable loader that matches the swipe-card aesthetic (3:4 aspect ratio, rounded corners) without relying on external assets.

## Decision drivers
- no GIF/video dependency — fully code-driven
- matches SwipeCard dimensions so it fits existing containers
- keeps React interactive by animating via refs + requestAnimationFrame instead of per-frame re-renders
- reusable across multiple screens

## Considered options
- **Spinning CD emoji with Tailwind `animate-spin`** _(rejected)_ — pros: trivial to implement, no new code; cons: not thematic, not reusable, poor visual fit for card-sized loaders
- **GIF or video asset** _(rejected)_ — pros: easy to drop in; cons: external asset, harder to theme/resize, adds network load
- **requestAnimationFrame + CSS transforms on refs** — pros: zero re-renders per frame, keeps UI responsive, fully customizable timing and geometry; cons: more code than a CSS-only spinner

## Decision
Implement `src/components/LoadingCards.tsx`, a client component that renders two stacked black/white cards and uses a state machine driven by `requestAnimationFrame` to pivot them around opposite bottom corners until they separate, swap z-index invisibly at max angle, and roll back with roles reversed. All timing constants (`ROLL_PHASE_MS`, `MAX_ROLL_DEG`, hold duration) are exposed at the top of the file for tuning. It replaces the spinning CD in `Deck.tsx` and `PreviewDeck.tsx` loading slots only; other CD usages (`smashed`, `not-found`, `DeckRecap`) are left untouched for now.

## Consequences
Loading states now have a branded, self-contained animation that scales with the parent card width. The rAF loop must be cleaned up on unmount (implemented). Because the rolled-out cards extend beyond the footprint (~3.5× width), the preview stage allows overflow intentionally. Future work may migrate remaining CD placeholders once the component is validated.