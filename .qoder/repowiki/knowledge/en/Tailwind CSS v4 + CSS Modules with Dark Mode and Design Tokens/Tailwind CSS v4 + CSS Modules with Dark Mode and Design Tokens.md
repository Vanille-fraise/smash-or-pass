---
kind: frontend_style
name: Tailwind CSS v4 + CSS Modules with Dark Mode and Design Tokens
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - postcss.config.mjs
    - package.json
    - src/components/Deck.module.css
    - src/components/SwipeCard.module.css
    - src/components/parallax/ParallaxCanvas.module.css
    - src/components/ImageUpload.module.css
---

## Styling System Overview

The project uses **Next.js 16** with **Tailwind CSS v4** (via `@tailwindcss/postcss` plugin) as its primary styling framework, combined with **CSS Modules** for component-scoped styles. There is no separate design system library — visual consistency is achieved through a small set of global CSS variables and Tailwind's built-in color/typography scale.

### Global Styles and Design Tokens

All global styles live in `src/app/globals.css`. The file imports Tailwind via the v4 syntax (`@import "tailwindcss"`) and defines the project's design tokens using CSS custom properties:

- `--background`, `--foreground`: theme colors that flip between light (`#ffffff` / `#171717`) and dark (`#0a0a0a` / `#ededed`) modes via `prefers-color-scheme: dark`.
- `--card-width`: responsive card sizing token (`min(90vw, 24rem)`).
- `--mobile-form-control-font-size`, `--mobile-form-control-line-height`: prevent iOS Safari auto-zoom on form inputs.
- Fonts are aliased through Tailwind's `@theme inline` block to `--font-geist-sans` and `--font-geist-mono`.

A single keyframe animation `mesh-drift` (40s ease-in-out infinite) provides a dynamic background effect exposed as `.animate-mesh-drift`.

### Component-Level Styling Pattern

Each UI component lives under `src/components/` and ships with a co-located `.module.css` file. These modules use the `@reference "../app/globals.css";` directive to access global tokens while keeping class names scoped. Components compose Tailwind utility classes via `@apply` inside their module rules (e.g., `Deck.module.css`, `SwipeCard.module.css`, `ParallaxCanvas.module.css`, `ImageUpload.module.css`).

Pages and layout components (e.g., `src/app/[lang]/dashboard/page.tsx`) apply Tailwind utilities directly in JSX `className` strings rather than through modules, mixing utility-first inline styling with module-based component styles.

### Dark Mode Strategy

Dark mode is **automatic**, driven by the browser's `prefers-color-scheme: dark` media query in `globals.css`. Tailwind's `dark:` variant is used throughout component CSS (e.g., `dark:border-zinc-700`, `dark:bg-zinc-900`, `dark:text-zinc-200`) to override colors per component. There is no user-facing theme toggle — the app follows the OS preference.

### Responsive Strategy

Responsiveness is handled entirely through Tailwind's responsive prefixes (`sm:`, `md:`) and fluid units like `dvh`, `min()`, and `calc()`. For example, `SwipeCard.module.css` sets perspective and transitions at the card level, while `Deck.module.css` computes card dimensions from viewport height (`--max-card-height: calc(100dvh - var(--navbar-height, 68px) - 160px)`). Mobile-specific behavior (like preventing iOS zoom) is isolated in a `@media (hover: none) and (pointer: coarse)` block.

### Animation and Motion

Animations are defined as CSS `@keyframes` within the relevant module files (e.g., `stampIn`, `floatUp` in `SwipeCard.module.css`; `mesh-drift` in `globals.css`). For complex interactive motion (3D tilt, parallax displacement), the project delegates to **Three.js** (`three` package) and **Framer Motion** (`framer-motion` dependency), keeping CSS animations reserved for simple state transitions and decorative effects.

### Key Files

- `src/app/globals.css` — global tokens, dark mode, base resets, shared animations
- `postcss.config.mjs` — Tailwind v4 PostCSS plugin registration
- `package.json` — declares `tailwindcss ^4` and `@tailwindcss/postcss ^4`
- `src/components/Deck.module.css` — card stack layout tokens and utility composition
- `src/components/SwipeCard.module.css` — interactive card, stamp overlays, particle animations
- `src/components/parallax/ParallaxCanvas.module.css` — Three.js canvas container and fallback image
- `src/components/ImageUpload.module.css` — upload area styling via `@apply`

### Conventions Observed

- Component-scoped styles always go in a sibling `.module.css` file referenced via `@reference` to `globals.css`.
- Utility classes are composed with `@apply` inside CSS modules rather than written inline in JSX for reusable component styles; pages may use inline `className` strings freely.
- Colors consistently use Tailwind's zinc palette (`zinc-50` through `zinc-950`) with `dark:` variants for contrast.
- Interactive surfaces use `will-change: transform` and explicit `user-select: none` / `-webkit-user-drag: none` to avoid selection artifacts during drag/swipe.
- No external CSS framework beyond Tailwind — no Bootstrap, Material UI, or styled-components.