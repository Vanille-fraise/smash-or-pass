---
kind: design
name: Centralize loading UI with a root LoaderProvider overlay
source: session
category: adr
---

# Centralize loading UI with a root LoaderProvider overlay

_Source: coding plans from commit period e1b6988 → 355e811 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
Six separate LoadingCards instances mounted independently across the app caused flash/jump on navigation: each loader restarted from a flat pose, had no fade, sat in different containers, and unmounted/mounted during route transitions.

## Decision drivers
- single source of truth for loading state
- smooth cross-navigation continuity
- no per-host loader boilerplate
- non-blocking transparent overlay

## Considered options
- **Per-page inline loaders (current)** _(rejected)_ — pros: simple per component; cons: flash/jump on nav, inconsistent sizing/positioning, rAF restarts every mount
- **Root persistent overlay via LoaderProvider** — pros: one LoadingCards instance ref-counted across navigations, unified fade-in/out, content gated until rest cycle finishes, transparent pointer-events-none so it never blocks clicks; cons: requires hosts to gate content with useLoaderGate and call beginNavigation before router.push

## Decision
Introduce src/context/LoaderContext.tsx with acquire/release keys, a nav bridge (beginNavigation), and revealAfterCycle; wrap the root layout with LoaderProvider so a single LoadingCards persists across all routes. Each host replaces its inline loader with a minimal spacer and gates rendering behind useLoaderGate's showContent flag.

## Consequences
All loaders share one animation loop, eliminating flash/jump on navigation. Hosts must remember to call beginNavigation before programmatic router.push and render placeholders until showContent becomes true. The overlay stays fully transparent at z-[9990] below toasts (z-[9999]).