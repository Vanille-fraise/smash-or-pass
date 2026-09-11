---
kind: frontend_style
name: Tailwind CSS v4 + CSS Modules Styling with Dark Mode and Mesh Gradient Backgrounds
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - postcss.config.mjs
    - src/app/layout.tsx
    - package.json
    - src/components/SwipeCard.module.css
    - src/components/Deck.module.css
    - src/components/DynamicBackground.tsx
    - src/app/[lang]/dashboard/page.tsx
---

## System Overview

The Smash-or-Pass Next.js app uses **Tailwind CSS v4** (via `@tailwindcss/postcss`) as its primary styling system, combined with **CSS Modules** for component-scoped styles. There is no separate `tailwind.config.js` — configuration lives in the single global stylesheet.

## Core Setup

- **PostCSS plugin**: `@tailwindcss/postcss` configured in `postcss.config.mjs`.
- **Global stylesheet**: `src/app/globals.css` imports Tailwind via `@import "tailwindcss"` and defines the design token surface.
- **Fonts**: Geist Sans and Geist Mono are loaded via `next/font/google` in `src/app/layout.tsx` and exposed as CSS variables (`--font-geist-sans`, `--font-geist-mono`).
- **Theme tokens**: The root `:root` block declares `--background` and `--foreground` colors, plus `--card-width`, `--mobile-form-control-font-size`, and `--mobile-form-control-line-height`. An `@theme inline` block maps these to Tailwind's semantic color tokens (`--color-background`, `--color-foreground`) and font families.
- **Dark mode**: A `prefers-color-scheme: dark` media query overrides `--background` to `#0a0a0a` and `--foreground` to `ededed`; components use the `dark:` variant throughout (e.g. `dark:border-zinc-700`, `dark:bg-zinc-900`).
- **Body defaults**: Arial/Helvetica sans-serif fallback, `max-width: 100vw`, `overflow-x: hidden`, and a mobile form zoom prevention rule for iOS Safari.

## Component-Level Styling Pattern

Components under `src/components/` follow a consistent pattern:

1. **CSS Modules per component** — each component has a sibling `.module.css` file (e.g. `SwipeCard.module.css`, `Deck.module.css`, `ParallaxCanvas.module.css`, `TuningPanel.module.css`, `TopNav.module.css`, `ImageUpload.module.css`, `LoadingCards.module.css`, `EmojiOverlay.module.css`).
2. **`@reference` directive** — modules begin with `@reference "../app/globals.css";` so they can consume global tokens without re-importing them.
3. **Utility-first composition** — module classes compose Tailwind utilities via `@apply` (e.g. `@apply flex w-full h-full max-w-3xl flex-col items-center justify-center gap-2 py-2;`) and layer custom properties on top (e.g. `--max-card-height`, `--actual-card-width`, `--stacked-card-scale`).
4. **Scoped animations** — keyframes and animation classes live inside the module (e.g. `stampIn`, `floatUp`, particle effects) rather than globally.
5. **Page-level JSX still uses inline `className` strings** — pages like `src/app/[lang]/dashboard/page.tsx` mix Tailwind utility classes directly in JSX alongside component props, using conditional class concatenation (template literals with `${active ? ... : ...}` patterns).

## Animation & Motion Library

- **Framer Motion** (`framer-motion`) is the only animation library used, imported in edit pages for `AnimatePresence` and `motion` transitions.
- **Custom CSS animations** coexist: `animate-mesh-drift` keyframe in `globals.css` drives a slow mesh gradient drift; stamp/particle keyframes live in `SwipeCard.module.css`.
- **Three.js** is present in dependencies but not part of the styling pipeline — it powers the parallax canvas separately from CSS.

## Design Tokens & Color Strategy

- **Semantic color tokens** come from Tailwind's zinc palette (`zinc-100` through `zinc-950`) plus accent colors (`emerald-400`, `green-500`, `red-500`).
- **No centralized token file** beyond `globals.css` — brand colors are hardcoded hex values in modules (e.g. `border-color: #22c55e` for the like stamp, `#ef4444` for the nope stamp).
- **Dynamic backgrounds**: `DynamicBackground.tsx` generates multi-layer radial gradients at runtime based on extracted image colors (via `colorthief`), animated by the shared `animate-mesh-drift` keyframe.

## Responsive Strategy

- **Mobile-first breakpoints** via Tailwind utilities (`sm:grid-cols-3`, `md:grid-cols-4`).
- **CSS custom properties** drive responsive sizing: `--card-width-from-height` computes card width from viewport height, `--mobile-form-control-font-size` prevents iOS auto-zoom.
- **Touch-specific rules**: `touch-none` on swipe cards, `(hover: none) and (pointer: coarse)` media query for touch-only form behavior.

## Constraints Observed

- No `tailwind.config.js` exists — all theme customization is done through `@theme inline` in `globals.css`.
- Components do not use a shared UI kit (no shadcn/radix/ui primitives); every visual element is built from raw Tailwind utilities and CSS Modules.
- Global CSS is intentionally minimal — layout resets, fonts, and one reusable `animate-mesh-drift` animation; everything else is scoped to modules or inline JSX.
- Images are served unoptimized (`images.unoptimized: true` in `next.config.ts`) from R2 and Google avatars via `remotePatterns`.