---
kind: frontend_style
name: Tailwind CSS v4 + Scoped Module CSS with CSS Variables Theming
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - src/app/layout.tsx
    - postcss.config.mjs
    - package.json
    - src/components/SwipeCard.module.css
    - src/components/Deck.module.css
    - src/components/TopNav.module.css
    - src/components/ImageUpload.module.css
    - src/components/EmojiOverlay.module.css
    - src/components/LoadingCards.module.css
    - src/components/parallax/ParallaxCanvas.module.css
    - src/components/preview/ParallaxSwipeCard.module.css
    - src/components/preview/PreviewDeck.module.css
    - src/components/preview/TuningPanel.module.css
---

## Styling System Overview

The app uses a hybrid styling approach combining **Tailwind CSS v4** (via `@tailwindcss/postcss`) for utility-first layout and typography, with **scoped CSS Modules** (`*.module.css`) for component-specific styles. There is no design system library (e.g., shadcn, MUI) — components are styled from scratch.

## Core Files

- `src/app/globals.css` — single source of global theme tokens, fonts, and base resets; imported via `@import "tailwindcss"` at the top.
- `src/app/layout.tsx` — loads Google Fonts (Geist Sans & Mono) as CSS custom properties (`--font-geist-sans`, `--font-geist-mono`) and applies them through Tailwind's `@theme inline` block.
- Each component under `src/components/` ships a paired `.module.css` file (e.g., `SwipeCard.module.css`, `Deck.module.css`, `TopNav.module.css`, `ImageUpload.module.css`, `EmojiOverlay.module.css`, `LoadingCards.module.css`, `ParallaxCanvas.module.css`, `PreviewDeck.module.css`, `TuningPanel.module.css`, `ParallaxSwipeCard.module.css`).
- `postcss.config.mjs` registers only `@tailwindcss/postcss`; no other PostCSS plugins.
- `package.json` pins `tailwindcss ^4` and `@tailwindcss/postcss ^4`.

## Architecture & Conventions

### Theme tokens in `globals.css`
- Design tokens are declared as CSS custom properties on `:root`: `--background`, `--foreground`, `--card-width`, `--mobile-form-control-font-size`, `--mobile-form-control-line-height`.
- These are exposed to Tailwind via an `@theme inline { --color-background: var(----background); ... }` block so utilities like `bg-background` / `text-foreground` resolve to the variables.
- Dark mode is handled purely via a `@media (prefers-color-scheme: dark)` media query that redefines `--background` and `--foreground`; no class-based dark-mode toggle exists in the codebase.
- Font families are registered as `--font-sans` / `--font-mono` pointing to the Geist font variables loaded by `layout.tsx`.

### Component-scoped CSS Modules
- Every UI component imports its own stylesheet via `import styles from "./X.module.css"` and applies classes through the `styles` namespace (e.g., `className={styles.card}`), keeping styles encapsulated per component.
- Components reference the global theme via `@reference "../app/globals.css"` at the top of each module, allowing them to use shared variables without duplicating them.
- Within modules, Tailwind utilities are composed using `@apply` (e.g., `@apply relative w-full max-w-sm aspect-[3/4] rounded-xl select-none touch-none cursor-grab active:cursor-grabbing;`), mixing scoped class names with utility composition.

### Responsive strategy
- No responsive breakpoints or media queries exist inside component modules; responsiveness is achieved through Tailwind utilities (e.g., `max-w-sm`, `w-full`, `aspect-[3/4]`) and CSS custom-property-driven sizing (e.g., `--actual-card-width: min(var(--card-width), calc(...))` in `Deck.module.css`).
- A single mobile-specific rule in `globals.css` targets `@media (hover: none) and (pointer: coarse)` to prevent iOS Safari auto-zoom on form inputs by setting `font-size: var(--mobile-form-control-font-size)`.

### Animations
- Global keyframes live in `globals.css` (e.g., `mesh-drift` for a dynamic background gradient).
- Component-level animations live in their respective `.module.css` files (e.g., `stampIn`, `floatUp` in `SwipeCard.module.css`).
- The project also uses **Framer Motion** (`framer-motion` dependency) for React-level motion; CSS animations are reserved for simple declarative effects.

### Typography
- Base font family falls back to `Arial, Helvetica, sans-serif` on `body`, while semantic text uses the Geist variable fonts injected via Tailwind's `--font-sans` / `--font-mono`.
- No custom type scale beyond Tailwind defaults; all sizing uses Tailwind's built-in scale.

### Color palette
- Colors come almost entirely from Tailwind's default zinc/slate palette plus brand accent colors used inline in component modules (`#22c55e` green for "like", `#ef4444` red for "nope"). No extended Tailwind config overrides were found.

## Constraints Observed

- All global style lives in one file (`src/app/globals.css`); there are no additional global CSS entry points.
- Component styles must be written in CSS Modules colocated next to the component; no global class names are reused across components.
- Dark mode is automatic via `prefers-color-scheme`; there is no user-facing theme toggle implemented.
- Tailwind v4 syntax is used exclusively (`@import "tailwindcss"` instead of `@tailwind base/utilities/preflight`; `@theme inline` block). No `tailwind.config.js` file exists — configuration is minimal and relies on defaults.