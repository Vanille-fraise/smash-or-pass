---
kind: frontend_style
name: Tailwind CSS v4 + Scoped Module CSS with Design Tokens and Dark Mode
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - postcss.config.mjs
    - next.config.ts
    - src/components/Deck.module.css
    - src/components/SwipeCard.module.css
    - src/components/LoadingCards.module.css
    - src/components/DynamicBackground.tsx
    - src/components/TopNav.module.css
    - src/components/ImageUpload.module.css
    - src/components/EmojiOverlay.module.css
---

## Styling System Overview

The project uses **Tailwind CSS v4** (via `@tailwindcss/postcss`) as the primary utility framework, combined with **scoped CSS modules** (`*.module.css`) for component-specific styles. The approach is a hybrid: global design tokens and base styles live in `src/app/globals.css`, while each component owns its styling in a co-located `.module.css` file imported via `import styles from "./X.module.css"`.

## Design Tokens & Theming

Global tokens are defined as CSS custom properties in `:root` inside `src/app/globals.css`:
- `--background`, `--foreground` — semantic color tokens used throughout the app
- `--card-width: min(90vw, 24rem)` — responsive card sizing token
- `--mobile-form-control-font-size`, `--mobile-form-control-line-height` — mobile input UX tokens

These are exposed to Tailwind via `@theme inline { --color-background: var(--background); --color-foreground: var(--foreground); --font-sans: var(--font-geist-sans); --font-mono: var(--font-geist-mono); }`, enabling `bg-background`, `text-foreground`, `font-sans`, etc. in both JSX and CSS modules.

Dark mode is handled automatically through `prefers-color-scheme: dark`, which redefines `--background` to `#0a0a0a` and `--foreground` to `ededed`. Component CSS modules use Tailwind's `dark:` variants (e.g., `dark:border-zinc-700`, `dark:bg-zinc-900`) to adapt per-component.

## Global Base Styles

`globals.css` provides:
- Reset-like defaults: `html, body { max-width: 100vw; overflow-x: hidden; }`
- Body theming via CSS variables
- A `button { cursor: pointer; }` override
- Mobile form control zoom prevention via `@media (hover: none) and (pointer: coarse)`
- A global `@keyframes mesh-drift` animation and `.animate-mesh-drift` utility class used by `DynamicBackground.tsx` for the animated gradient background

## Component-Level Styling Conventions

Each component follows a consistent pattern:
1. Co-located `ComponentName.module.css` file
2. Import via `import styles from "./ComponentName.module.css"`
3. Use of `@reference "../app/globals.css";` at the top of module files to access global tokens/animations without polluting the cascade
4. Heavy reliance on Tailwind utility classes via `@apply` within CSS modules (e.g., `@apply relative mx-auto aspect-[3/4];`)
5. BEM-style class names (`.container`, `.card`, `.overlay`, `.stamp`, etc.)
6. CSS custom properties for dynamic values computed in JS (e.g., `--actual-card-width`, `--stacked-card-scale`, `--offset-x`, `--offset-y`, `--stamp-duration`, `--max-card-height`)

Key visual patterns observed across components:
- Cards use `aspect-[3/4]` ratio consistently
- Rounded corners via `rounded-xl` / `rounded-md`
- Z-index layering: cards stack at `z-19`/`z-20`, particles at `z-[2147483647]`
- Touch-friendly interactions: `touch-none`, `cursor-grab`, `active:cursor-grabbing`
- Performance optimizations: `will-change: transform`, `transform-origin` set explicitly
- Gradient overlays using `bg-gradient-to-t from-black/60 to-transparent`

## Utility Components

`DynamicBackground.tsx` renders an animated mesh gradient background using inline `radial-gradient` CSS generated from props, driven by a `velocity` prop that adjusts playback rate. It uses the global `animate-mesh-drift` keyframe and a fixed `z-[1]` positioning.

## Responsive Strategy

- Fluid card sizing via `min(90vw, 24rem)` and CSS variable-driven width calculations
- Mobile-specific font sizing for form controls to prevent iOS Safari auto-zoom
- Responsive grid layouts using Tailwind breakpoints (e.g., `grid-cols-2 sm:grid-cols-3 md:grid-cols-4`)
- Safe area handling via `env(safe-area-inset-bottom)`

## What Is NOT Used

- No separate `tailwind.config.js` — configuration is minimal and relies on Tailwind v4's new config-less setup
- No external UI component library (no shadcn, MUI, AntD, etc.)
- No CSS-in-JS libraries (styled-components, emotion, etc.)
- No SCSS/Sass preprocessing beyond PostCSS
- No CSS-in-JS animations — all animations are CSS `@keyframes` or Tailwind utilities