---
kind: design
name: Centralize loading UI in a root LoaderProvider overlay
source: session
category: adr
---

# Centralize loading UI in a root LoaderProvider overlay

_Source: coding plans from commit period 57b3191 → e1b6988 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
Six separate `<LoadingCards>` instances (Deck card slot, Deck `isFinished`, PreviewDeck, DeckRecap, smashed, `[lang]`/not-found, root not-found) each mounted fresh, causing the rAF animation to restart from flat, no fade-in/out, size/position jumps between containers, and a flash when navigation unmounted one loader and mounted another.

## Decision drivers
- single source of truth for loading state
- smooth cross-navigation continuity
- no layout shift while content is hidden
- SSG-safe root placement

## Considered options
- **Per-page inline loaders (existing)** _(rejected)_ — pros: simple per-component control; cons: animation restarts on every mount; z-index/size mismatch; flash during navigation; duplicated emoji context
- **Root persistent overlay driven by ref-counted keys + nav bridge** — pros: one `LoadingCards` instance across navigations; fades in/out with rest cycle; transparent non-blocking layer; hosts gate content via `useLoaderGate`; cons: requires wiring `beginNavigation()` on programmatic routes; hosts must render placeholders until finish cycle completes

## Decision
Introduce `src/context/LoaderContext.tsx` with a `LoaderProvider` placed in `src/app/layout.tsx`. The provider owns a single `LoadingCards` mounted only while active, ref-counted by `acquire`/`release` keys, plus a transient `nav` key bridging `router.push` so the overlay stays visible across page transitions. Hosts replace inline loaders with `useLoaderGate(key)` and call `beginNavigation()` before programmatic navigations; 404 pages use `revealAfterCycle` to play one rest cycle before redirecting.

## Consequences
All loading UX is now uniform: transparent overlay at `z-[9990]` below toasts (`z-[9999]`), 200ms opacity fade matching SwipeCard, cards centered at `LOADING_CARDS_WIDTH_CSS`. Navigation flashes are eliminated because the overlay never unmounts mid-transition. New cost: every route that loads data must acquire/release a stable key and render a placeholder until `showContent` becomes true; programmatic navigations should call `beginNavigation()`. Backdrop and content cross-fade are deferred to a later animation pass.