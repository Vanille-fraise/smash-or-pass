---
kind: frontend_style
name: Tailwind CSS v4 + CSS Modules with Dark Mode Design Tokens
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - postcss.config.mjs
    - src/app/layout.tsx
    - package.json
    - src/components/TopNav.module.css
    - src/components/SwipeCard.module.css
    - src/app/[lang]/dashboard/page.tsx
---

## Styling System Overview

The Smash-or-Pass admin dashboard uses **Tailwind CSS v4** (via `@tailwindcss/postcss` and the `tailwindcss` v4 package) as its primary styling framework, combined with **CSS Modules** for component-scoped styles. The project is a Next.js 16 application that leverages Tailwind's new v4 engine — no `tailwind.config.js` file exists; configuration is done via CSS imports.

## Core Files and Setup

- **`src/app/globals.css`** — Global stylesheet that imports Tailwind (`@import "tailwindcss"`) and defines design tokens using CSS custom properties under an `@theme inline` block. It exposes `--color-background`, `--color-foreground`, `--font-sans`, and `--font-mono` as theme variables.
- **`postcss.config.mjs`** — Registers `@tailwindcss/postcss` as the only PostCSS plugin.
- **`package.json`** — Declares `tailwindcss: ^4` and `@tailwindcss/postcss: ^4` as dev dependencies.
- **`src/app/layout.tsx`** — Loads Google Fonts (Geist Sans/Mono) and injects their CSS variable names into the `<body>` class, which are then consumed by the Tailwind theme in `globals.css`.

## Design Tokens and Theming

Design tokens are centralized in `src/app/globals.css`:
- Semantic color tokens: `--background` (light: `#ffffff`, dark via `prefers-color-scheme: dark`: `#0a0a0a`) and `--foreground` (light: `#171717`, dark: `#ededed`).
- Typography tokens: `--font-geist-sans` and `--font-geist-mono` mapped to `--font-sans` / `--font-mono` via `@theme inline`.
- Mobile form controls: `--mobile-form-control-font-size: 16px` and `--mobile-form-control-line-height: 1.5` used to prevent iOS Safari auto-zoom on focused inputs.
- A `--card-width: min(90vw, 24rem)` token is defined but not widely referenced.

Dark mode is handled purely through the browser's `prefers-color-scheme` media query — there is no manual light/dark toggle in the codebase.

## Styling Conventions Observed

1. **Page-level components use inline Tailwind `className` strings directly in JSX.** For example, `src/app/[lang]/dashboard/page.tsx` composes many utility classes inline (e.g., `bg-zinc-900`, `border-zinc-800`, `text-zinc-500`, `rounded-xl`, `grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4`). This is the dominant pattern for pages and simple UI fragments.

2. **Reusable or complex components use CSS Modules with `@apply`.** Component files like `TopNav.module.css`, `SwipeCard.module.css`, `Deck.module.css`, `EmojiOverlay.module.css`, `ImageUpload.module.css`, `LoadingCards.module.css`, and `ParallaxSwipeCard.module.css` define scoped classes that compose Tailwind utilities via `@apply`. Each module starts with `@reference "../app/globals.css"` so it can consume the global design tokens and Tailwind directives.

3. **Color palette is predominantly zinc-based with semantic accent colors.** The dashboard heavily uses the zinc scale (`zinc-50` through `zinc-950`) for surfaces, borders, and text hierarchy. Accent colors include `emerald-*` for positive/verified states and green/red (`#22c55e`, `#ef4444`) for swipe stamp overlays. No custom color tokens beyond background/foreground are defined in `globals.css`; all other colors come from Tailwind's built-in palette.

4. **Responsive design uses Tailwind's responsive prefixes.** Breakpoints follow Tailwind defaults (`sm:`, `md:`), applied both inline and in CSS modules (e.g., `sm:px-6`, `sm:grid-cols-3`).

5. **Animations are split between CSS keyframes and Framer Motion.** Custom keyframes live in CSS modules (`stampIn`, `floatUp`, `particle`) and in `globals.css` (`mesh-drift` animation). Complex motion (swipe gestures, transitions) is handled by `framer-motion` imported at the React level.

6. **Glassmorphism and backdrop effects are common.** Components like `TopNav` and `DashboardLayout` use `backdrop-blur-md`, `backdrop-blur-xl`, and semi-transparent backgrounds (`bg-white/30`, `dark:bg-black/30`) to create frosted-glass panels.

## Constraints and Enforced Rules

- There is no `tailwind.config.js` — all Tailwind configuration must go through CSS (`@theme` blocks) or PostCSS plugins. This is enforced by the absence of any config file and the v4-only setup in `postcss.config.mjs`.
- All CSS modules reference the global stylesheet via `@reference "../app/globals.css"` rather than re-importing Tailwind, ensuring a single source of truth for the theme.
- The root layout applies `antialiased` globally to the body, making anti-aliasing a default across all pages.
- Images are served unoptimized (`images.unoptimized: true` in `next.config.ts`), so visual assets rely on client-side handling rather than Next.js image optimization.

## Notable Absences

- No dedicated design system library (no Radix, shadcn/ui, MUI, etc.).
- No CSS-in-JS runtime (styled-components, emotion) — styling is entirely static CSS/Tailwind plus Framer Motion for animations.
- No custom Tailwind plugin or extended theme configuration beyond the `@theme inline` block in `globals.css`.