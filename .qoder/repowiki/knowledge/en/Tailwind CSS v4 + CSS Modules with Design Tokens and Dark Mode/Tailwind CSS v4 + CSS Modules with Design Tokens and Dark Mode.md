---
kind: frontend_style
name: Tailwind CSS v4 + CSS Modules with Design Tokens and Dark Mode
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - postcss.config.mjs
    - package.json
    - src/app/layout.tsx
    - src/components/Deck.module.css
    - src/components/SwipeCard.module.css
    - src/components/ImageUpload.module.css
    - src/components/TopNav.module.css
---

## Styling System Overview

The Smash or Pass app uses **Tailwind CSS v4** (via `@tailwindcss/postcss` plugin) as its primary styling framework, combined with **CSS Modules** for component-scoped styles. There is no separate `tailwind.config.ts` — configuration is inlined via the new Tailwind v4 `@theme inline` directive.

## Core Architecture

### Global Styles (`src/app/globals.css`)
- Imports Tailwind via `@import "tailwindcss"` (v4 syntax).
- Defines design tokens as CSS custom properties on `:root`: `--background`, `--foreground`, `--card-width`, `--mobile-form-control-font-size`, `--mobile-form-control-line-height`.
- Exposes tokens to Tailwind via `@theme inline { --color-background, --color-foreground, --font-sans, --font-mono }`, mapping them to Geist Sans/Mono fonts loaded from `next/font/google`.
- Implements automatic dark mode using `@media (prefers-color-scheme: dark)` that swaps background/foreground variables.
- Provides a global mesh gradient keyframe animation (`mesh-drift`) and an `.animate-mesh-drift` utility class.
- Includes mobile-specific fixes: prevents iOS Safari auto-zoom on focused form controls by forcing font size ≥16px.

### Component Styles (CSS Modules)
Each complex component ships a paired `.module.css` file imported alongside it:
- `Deck.module.css` — card stack layout, preload cards, stacked card transforms, empty state, controls, progress stats.
- `SwipeCard.module.css` — draggable card surface, image overlay, stamp overlays (like/nope), particle animations.
- `PreviewDeck.module.css`, `ParallaxSwipeCard.module.css`, `TopNav.module.css`, `ImageUpload.module.css`, `LoadingCards.module.css`, `EmojiOverlay.module.css` — per-component scoped styles.
- All module files begin with `@reference "../app/globals.css";` so they can use the shared design tokens and Tailwind utilities without re-importing globals.
- Components mix Tailwind utility classes (e.g., `@apply flex w-full h-full ...`) with custom CSS properties for dynamic values like `--max-card-height`, `--actual-card-width`, `--stacked-card-scale`, `--stamp-duration`, `--offset-x`, `--offset-y`.

### Page-Level Styling
Pages under `src/app/[lang]/...` compose layouts primarily with Tailwind utility classes directly in JSX (e.g., `className="flex h-[100dvh] flex-col overflow-hidden overscroll-none touch-none items-center justify-center font-sans"`). Some pages also pass inline `style={{ paddingTop: 'var(--navbar-height, 68px)' }}` to account for the fixed navbar height.

## Typography & Fonts
- Uses Google Fonts via Next.js `next/font/google`: `Geist` (sans) and `Geist_Mono` (mono), exposed as CSS variables `--font-geist-sans` and `--font-geist-mono`.
- The root `<body>` applies both variable names plus `antialiased`.
- Tailwind's `font-sans` maps to the Geist sans variable through the `@theme inline` block.

## Responsive Strategy
- Mobile-first responsive sizing using Tailwind breakpoints and viewport units (`h-[100dvh]`, `min(90vw, 24rem)`).
- Card dimensions are computed dynamically via CSS custom properties (`--max-card-height`, `--card-width-from-height`, `--actual-card-width`) to keep cards proportional to available viewport height.
- Touch-friendly defaults: `touch-none`, `overscroll-none`, `select-none`, `cursor-grab` on interactive cards.
- Safe area insets respected via `env(safe-area-inset-bottom)`.

## Color & Theming
- Monochrome base palette centered on zinc tones (`zinc-300`, `zinc-500`, `zinc-600`, `zinc-700`, `zinc-800`, `zinc-900`) with semantic accent colors: red (`bg-red-500`) for dislike/smash, green (`bg-green-500`) for like/pass.
- Dark mode is fully automatic via `prefers-color-scheme`; components consistently pair light/dark variants using Tailwind's `dark:` prefix (e.g., `border-zinc-300 dark:border-zinc-700`).
- No explicit theme toggle — relies on OS preference.

## Animation & Motion
- CSS `@keyframes` for stamp-in effects, floating particles, and mesh gradient drift.
- Framer Motion (`framer-motion` dependency) is available for more complex interactions but most motion is handled via CSS transitions and transforms.
- Performance hints: `will-change: transform`, `pointer-events: none` on decorative layers, z-index layering for card stacks.

## Constraints Observed
- No external UI component library (no shadcn, MUI, etc.) — all UI is built from scratch with Tailwind + CSS Modules.
- No SCSS/Sass — only plain CSS modules.
- No `tailwind.config.js/ts` file; all customization goes through `@theme inline` in `globals.css`.
- Components avoid inline style objects except for dynamic runtime values (e.g., drag transforms); static styling is always via className or CSS modules.