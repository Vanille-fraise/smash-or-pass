---
kind: frontend_style
name: Tailwind v4 + CSS Modules styling system with dark-mode design tokens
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
    - src/components/TopNav.module.css
    - src/components/DynamicBackground.tsx
---

## What system/approach is used

The project styles its Next.js 16 UI with **Tailwind CSS v4** (via `@tailwindcss/postcss` in `postcss.config.mjs`) and a small set of **per-component CSS modules** (`.module.css`). There is no separate Tailwind config file — configuration is done through the new v4 `@import "tailwindcss"` directive and an inline `@theme` block. The visual theme is built on CSS custom properties (`--background`, `--foreground`, `--card-width`, `--mobile-form-control-font-size/line-height`) that are mapped into Tailwind's semantic color/font tokens via `@theme inline { --color-background, --color-foreground, --font-sans, --font-mono }`. A `prefers-color-scheme: dark` media query swaps the root variables to a near-black palette (`#0a0a0a` background, `#ededed` foreground), giving the app automatic light/dark mode without any JS toggle.

## Key files and packages

- `src/app/globals.css` — single global stylesheet; imports Tailwind v4, declares `@theme` tokens, base resets, mobile form zoom prevention, and the `animate-mesh-drift` keyframes used by the dynamic background.
- `postcss.config.mjs` — registers only `@tailwindcss/postcss`; no PostCSS plugins beyond Tailwind.
- `package.json` — pins `tailwindcss ^4` and `@tailwindcss/postcss ^4` as dev dependencies; runtime deps include `framer-motion`, `three`, `recharts` for animation/3D/charts but no UI component library.
- Per-component CSS modules under `src/components/`: `Deck.module.css`, `SwipeCard.module.css`, `ParallaxCanvas.module.css`, `TopNav.module.css`, `TuningPanel.module.css`, `EmojiOverlay.module.css`, `ImageUpload.module.css`, `LoadingCards.module.css`.
- Page-level components (e.g. `src/app/[lang]/dashboard/page.tsx`) use **inline Tailwind utility classes** directly in JSX rather than modules.

## Architecture and conventions

1. **Global token layer**: All colors, fonts, and layout tokens live in `globals.css` as CSS variables. Components never hard-code brand colors — they reference Tailwind semantic tokens like `bg-foreground`, `text-foreground`, `border-zinc-*`, `dark:` variants, which resolve from those variables.
2. **Component-scoped styles via CSS modules**: Each complex component has a matching `.module.css` file that uses `@reference "../app/globals.css"` to access the global tokens and composes Tailwind utilities with `@apply` (e.g. `@apply flex w-full h-full max-w-3xl flex-col items-center justify-center gap-2 py-2;`). This keeps per-component rules isolated while reusing the shared token system.
3. **Page/layout pages use inline Tailwind utilities**: Dashboard and other page components compose their UI directly with `className="..."` strings using Tailwind's zinc/emerald palette, responsive breakpoints (`sm:grid-cols-3 md:grid-cols-4`), and hover states — no module files for these pages.
4. **Dark mode via `prefers-color-scheme`**: No explicit theme context or toggle; the `@media (prefers-color-scheme: dark)` block in `globals.css` flips `--background`/`--foreground`, and components opt into dark variants with `dark:` prefixed utilities (e.g. `dark:border-zinc-700`, `dark:bg-zinc-900`).
5. **Responsive strategy**: Mobile-first Tailwind utilities combined with CSS `dvh` units (`calc(100dvh - var(--navbar-height, 68px) - 160px)`) and `env(safe-area-inset-bottom)` for safe areas. A dedicated `@media (hover: none) and (pointer: coarse)` block prevents iOS Safari auto-zoom on inputs.
6. **Animation approach**: Custom `@keyframes mesh-drift` in globals drives a slow parallax gradient background (`DynamicBackground.tsx`); component modules declare their own keyframes (e.g. `stampIn`, `floatUp` in `SwipeCard.module.css`). Framer Motion is available for React-level motion but most transitions are CSS `transition` / `animation`.
7. **Three.js canvas overlay**: The parallax surface lives in `ParallaxCanvas.module.css` as a `pointer-events-none` absolute overlay so it never intercepts drag/swipe events handled by the parent card.

## Conventions and constraints

- **No external UI component library** — buttons, modals, badges, and cards are hand-built with Tailwind utilities and CSS modules.
- **All colors flow through CSS variables** defined in `globals.css`; components should not introduce new hardcoded hex values for branding (the few raw hexes in `SwipeCard.module.css` like `#22c5e2` are for stamp accents).
- **Dark-mode support is mandatory**: every styled element that uses a color must provide a `dark:` variant when the base color would be unreadable on dark backgrounds (observed consistently across modules).
- **Per-component scoping**: complex component styles go in a sibling `.module.css` file referenced via `@reference "../app/globals.css"`; simple page layouts stay inline with Tailwind utilities.
- **Mobile ergonomics**: input font size is locked to `var(--mobile-form-control-font-size)` (16px) on touch devices to avoid iOS zoom; `touch-none` and `select-none` are applied to interactive cards to prevent accidental text selection during drags.
- **Z-index layering convention**: parallax canvases and overlays use high z-indices (`z-40`, `z-50`, `z-[1]`, `z-index: 2147483647` for particle overlays) to keep the Three.js surface above content but below modal panels.