---
kind: frontend_style
name: Tailwind CSS v4 + CSS Modules with Design Tokens and Dark Mode
category: frontend_style
scope:
    - '**'
source_files:
    - postcss.config.mjs
    - src/app/globals.css
    - src/components/Deck.module.css
    - src/components/SwipeCard.module.css
    - src/components/TopNav.module.css
    - src/components/parallax/ParallaxCanvas.module.css
    - src/components/preview/PreviewDeck.module.css
---

## What system/approach is used

The project uses **Tailwind CSS v4** (via `@tailwindcss/postcss`) as the primary styling engine, combined with **CSS Modules** for component-scoped styles. Global design tokens are declared in `src/app/globals.css` using CSS custom properties and Tailwind's new `@theme inline` directive. There is no separate design-system package — tokens live directly in CSS.

## Key files and packages

- `postcss.config.mjs` — registers `@tailwindcss/postcss` (Tailwind v4 plugin).
- `src/app/globals.css` — root token definitions, theme injection, dark-mode overrides, global resets, and a shared mesh-gradient animation.
- Per-component `.module.css` files under `src/components/` — each UI component owns its scoped stylesheet.
- `next.config.ts` — sets `images.unoptimized: true`, which affects how styled images render.

## Architecture and conventions

### Token layer (`globals.css`)
- Light/dark palette exposed via `--background` / `--foreground` on `:root`, toggled through a `prefers-color-scheme: dark` media query.
- Semantic tokens `--color-background` and `--color-foreground` are mapped into Tailwind's theme via `@theme inline`, so utilities like `bg-background`, `text-foreground` work everywhere without class proliferation.
- Typography tokens `--font-sans` and `--font-mono` point to `--font-geist-sans` / `--font-geist-mono`.
- Layout tokens include `--card-width: min(90vw, 24rem)` and mobile form-control sizing variables (`--mobile-form-control-font-size`, `--mobile-form-control-line-height`).
- A global `@keyframes mesh-drift` animation and `.animate-mesh-drift` utility are defined once and reused by dynamic backgrounds.

### Component style layer
- Every component has a co-located `.module.css` file imported via `import styles from "./X.module.css"` and applied with `className={styles.className}`.
- Styles use the `@reference "../app/globals.css";` (or equivalent relative path) pragma at the top of each module so that `@apply` can reference Tailwind utilities and the global theme tokens without importing them at runtime.
- Styling is predominantly done via Tailwind's `@apply` directive inside CSS Modules, mixing utility classes with small amounts of raw CSS for things like `perspective`, `will-change`, keyframes, and `object-fit` overrides.
- The card stack layout lives in `Deck.module.css` and is intentionally reused by both production (`components/Deck.tsx`) and preview (`components/preview/PreviewDeck.tsx`) so the two surfaces never drift visually.

### Dark mode strategy
- Automatic dark mode via `prefers-color-scheme: dark` in `globals.css` redefines `--background` and `--foreground`. Components then derive their colors from `text-foreground`, `bg-background`, and Tailwind's built-in `dark:` variants (e.g., `dark:border-zinc-700`, `dark:bg-zinc-900`).
- Glassmorphism-style panels in `TopNav.module.css` use semi-transparent backgrounds (`bg-white/30`, `dark:bg-black/30`) plus `backdrop-blur-md` / `backdrop-blur-xl` to adapt to light/dark contexts.

### Responsive strategy
- Mobile-first responsive breakpoints are used via Tailwind utilities (e.g., `sm:px-6`, `max-w-sm`, `aspect-[3/4]`).
- Card width adapts between viewport percentage and fixed rem via CSS variables computed in `Deck.module.css`: `--max-card-height: calc(100dvh - var(--navbar-height, 68px) - 160px)` → `--actual-card-width: min(var(--card-width), var(--card-width-from-height))`.
- Touch-specific behavior is handled with `touch-none`, `cursor-grab`/`active:cursor-grabbing`, and an iOS auto-zoom prevention block targeting `input:not([type=...])` when `hover: none and pointer: coarse`.

### Animation and motion
- Animations are declared locally in the relevant `.module.css` files (e.g., `stampIn`, `floatUp` in `SwipeCard.module.css`; `mesh-drift` in `globals.css`).
- Performance-sensitive transforms use `will-change: transform` on animated layers (`.innerContent`, `.floatLayer`, `.subjectShadow`).
- The parallax canvas layer is explicitly `pointer-events: none` so it never intercepts drag/swipe events from the card wrapper.

## Conventions and constraints

- **One stylesheet per component**: every React component in `src/components/` ships with a matching `.module.css` file; there are no global class names beyond those in `globals.css`.
- **No inline `style={{}}` for visual rules**: visual presentation goes into CSS Modules; inline styles are reserved for imperative values driven by JS (e.g., per-frame `transform` during tilt).
- **Theme tokens over magic strings**: colors, fonts, and spacing come from Tailwind utilities or the `--color-*` / `--font-*` tokens injected via `@theme inline`; hardcoded color literals appear only in stamp effects where brand colors are intentional.
- **Dark mode via CSS variables**: components should not hardcode light/dark palettes; they rely on `text-foreground`, `bg-background`, and `dark:` variants.
- **Shared deck layout reuse**: the preview page imports `Deck.module.css` rather than duplicating card-stack styles, enforced by the comment in `PreviewDeck.module.css` stating that preview and production must never drift.
- **Canvas fallback contract**: `ParallaxCanvas.module.css` defines a flat `.fallbackImage` and `.underlayImage` that match the WebGL canvas dimensions exactly, ensuring a card never renders blank if Three.js fails to initialize.