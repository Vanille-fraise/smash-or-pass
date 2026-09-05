---
kind: design
name: Use a code-driven requestAnimationFrame LoadingCards component instead of CSS spinners
source: session
category: adr
---

# Use a code-driven requestAnimationFrame LoadingCards component instead of CSS spinners

_Source: coding plans from commit period b58d13a → b4e16af — records intent at planning time; the implementation may lag or differ._

## Context
The deck and preview-deck card-loading empty states previously used a spinning CD emoji (`animate-spin`), which did not match the swipe-card visual language. A new loading indicator was needed that feels native to the app's card-based UI.

## Decision drivers
- visual consistency with swipe cards (3:4 aspect, rounded corners)
- smooth interactive animation without per-frame React re-renders
- no external assets (GIF/video) so it stays fully code-driven

## Considered options
- **CSS-only spinner (existing `animate-spin` emoji)** _(rejected)_ — pros: trivial to implement; no new code; cons: does not match card aesthetic; generic icon
- **GIF or video asset for the rolling cards animation** _(rejected)_ — pros: simple to drop in; cons: adds an asset dependency; harder to tweak timing/geometry; less crisp on high-DPI screens
- **requestAnimationFrame-driven transforms on refs** — pros: avoids React re-render overhead each frame; keeps the page interactive during load; allows precise control over easing and geometry; cons: more complex implementation than CSS animations

## Decision
Implement `src/components/LoadingCards.tsx`, a client component that animates two stacked black/white cards using `requestAnimationFrame` writing directly to DOM refs. The cycle pivots top/bottom cards around opposite bottom corners, swaps z-index at full separation (~70°), and repeats indefinitely. It replaces the spinning CD only in `Deck.tsx` and `PreviewDeck.tsx` loading slots.

## Consequences
The loader now visually matches the swipe cards and runs smoothly without blocking renders. Timing constants (`MAX_ROLL_DEG`, `ROLL_PHASE_MS`) are exposed at the top of the file for easy tuning. Other screens (`smashed`, `not-found`, `DeckRecap`) still use the old spinner and can be migrated later.