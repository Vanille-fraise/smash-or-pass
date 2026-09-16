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
    - src/components/SwipeCard.module.css
    - src/components/Deck.module.css
    - src/components/parallax/ParallaxCanvas.module.css
    - src/components/TopNav.module.css
---

## Styling System Overview

The project uses **Tailwind CSS v4** (via `@tailwindcss/postcss` in PostCSS) as its primary styling framework, combined with **CSS Modules** for component-scoped styles. This is a Next.js App Router project built on Next.js 16 / React 19.

### Core Stack
- **Tailwind CSS v4**: Installed via `tailwindcss: ^4` and `@tailwindcss/postcss: ^4`, configured through `postcss.config.mjs` with only the Tailwind plugin enabled — no custom config file, relying on Tailwind v4's new CSS-first configuration model.
- **CSS Modules**: Every interactive or visually complex component ships with a sibling `.module.css` file (e.g. `SwipeCard.module.css`, `Deck.module.css`, `ParallaxCanvas.module.css`, `TopNav.module.css`, `TuningPanel.module.css`, `EmojiOverlay.module.css`, `ImageUpload.module.css`, `LoadingCards.module.css`).
- **Global styles**: Centralized in `src/app/globals.css`, which imports Tailwind via `@import "tailwindcss"` and defines design tokens using CSS custom properties.

### Design Tokens & Theming
Design tokens are defined as CSS custom properties in `:root` within `globals.css`:
- `--background`, `--foreground`: semantic color tokens used throughout components via Tailwind's `bg-foreground`, `text-foreground`, etc.
- `--card-width: min(90vw, 24rem)`: shared card sizing token consumed by `Deck.module.css` to compute responsive card dimensions.
- `--mobile-form-control-font-size`, `--mobile-form-control-line-height`: mobile-specific form control tokens.
- `--navbar-height`: referenced by `Deck.module.css` to compute available card height.

Theming uses Tailwind v4's `@theme inline` directive to map semantic tokens (`--color-background`, `--color-foreground`, `--font-sans`, `--font-mono`) to CSS variables, enabling consistent usage across components. Dark mode is implemented via a `prefers-color-scheme: dark` media query that overrides `--background` and `--foreground` at the root level — there is no manual dark-mode toggle; it follows the system preference.

### Typography
- Default font stack declared in `body`: `Arial, Helvetica, sans-serif`.
- Tailwind theme maps `--font-sans` to `var(--font-geist-sans)` and `--font-mono` to `var(--font-geist-mono)`, indicating Geist fonts are expected to be loaded elsewhere (likely via Next.js font optimization).

### Responsive Strategy
- Uses Tailwind's utility classes extensively for responsive layouts (e.g. `sm:px-6`, `w-full max-w-sm`, `max-w-3xl`).
- Mobile-specific behavior is handled via `@media (hover: none) and (pointer: coarse)` in `globals.css` to prevent iOS Safari auto-zoom on focused inputs by setting `font-size: var(--mobile-form-control-font-size)`.
- Card sizing is computed dynamically using CSS variables combining viewport units and aspect ratios (`calc(100dvh - var(--navbar-height, 68px) - 160px) * 0.75`).

### Component Styling Conventions
- Components use a hybrid approach: Tailwind utility classes via `@apply` inside CSS Modules (e.g. `@apply relative w-full max-w-sm aspect-[3/4] rounded-xl select-none touch-none cursor-grab active:cursor-grabbing;`) combined with direct CSS properties for performance-critical animations and transforms.
- Components reference global tokens via `@reference "../app/globals.css"` at the top of each module so they can consume `--background`, `--foreground`, and other tokens without importing them directly.
- Interactive states follow consistent patterns: hover effects use opacity transitions (`transition hover:bg-white/40`), disabled states use `disabled:opacity-40`, focus states rely on default browser focus rings.
- Glassmorphism effects are achieved with `backdrop-blur-md`, `backdrop-blur-xl`, and semi-transparent backgrounds (`bg-white/30`, `dark:bg-black/30`).

### Animation Approach
- CSS `@keyframes` are defined locally in modules for component-specific animations: `stampIn` (for like/nope swipe stamps), `floatUp` (for particle effects), and `mesh-drift` (a dynamic mesh gradient animation in `globals.css`).
- Performance optimizations include `will-change: transform` on animated elements and `transform`-only animations to leverage GPU acceleration.
- Framer Motion (`framer-motion: ^12.23.26`) is listed as a dependency but appears to be used sparingly; most motion is handled via CSS transitions and keyframes.

### Color Palette
- The palette centers around Tailwind's zinc scale (`zinc-900`, `zinc-800`, `zinc-700`, `zinc-500`, `zinc-300`, `zinc-200`) for neutral UI elements.
- Semantic colors are used for actions: green (`#22c55e` / `green-500`) for "like", red (`#ef4444` / `red-500`) for "nope".
- All colors respect dark mode through Tailwind's `dark:` variant syntax applied consistently across components.

### Layout & Structure
- Global layout constraints: `html, body { max-width: 100vw; overflow-x: hidden; }` prevents horizontal scroll.
- Safe area handling via `margin-bottom: max(env(safe-area-inset-bottom), 1rem)` for mobile devices with notches.
- Z-index layering is explicit: cards stack at z-index 19–20, overlays at z-index 2147483647 (maximum integer), navigation at z-index 40.