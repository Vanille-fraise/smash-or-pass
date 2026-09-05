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
    - src/components/TopNav.module.css
    - src/components/LoadingCards.module.css
    - src/components/ImageUpload.module.css
    - src/components/EmojiOverlay.module.css
    - src/components/preview/ParallaxSwipeCard.module.css
    - src/components/preview/PreviewDeck.module.css
---

## Styling System Overview

The Smash-or-Pass Next.js app uses **Tailwind CSS v4** as its primary utility framework, combined with **CSS Modules** for component-scoped styles. There is no separate design system library (e.g., shadcn/ui, Radix) — styling is built in-house using Tailwind utilities and hand-written CSS modules.

## Core Stack

- **Tailwind CSS v4** (`tailwindcss@^4`, `@tailwindcss/postcss@^4`) configured via PostCSS (`postcss.config.mjs`), imported globally with `@import "tailwindcss"` in `src/app/globals.css`.
- **CSS Modules**: Every interactive or visually complex component ships a sibling `.module.css` file (e.g., `SwipeCard.module.css`, `Deck.module.css`, `TopNav.module.css`, `LoadingCards.module.css`, `ImageUpload.module.css`, `EmojiOverlay.module.css`, `ParallaxSwipeCard.module.css`, `PreviewDeck.module.css`). Components import them as `import styles from "./X.module.css"` and apply classes via the `styles` object.
- **No global utility classes in JSX**: Component markup stays clean; all layout/spacing/color is expressed through the module's class strings.

## Design Tokens & Theme

Global tokens live in `src/app/globals.css`:

- **CSS custom properties** define the color palette: `--background`, `--foreground`, plus `--card-width`, `--mobile-form-control-font-size`, `--mobile-form-control-line-height`.
- **Dark mode** is handled via `prefers-color-scheme: dark` media query that redefines `--background` and `--foreground`.
- **Tailwind `@theme inline` block** exposes these tokens to Tailwind as `color-background`, `color-foreground`, `font-sans`, `font-mono` so they can be referenced as `bg-background`, `text-foreground`, etc.
- **Fonts**: `--font-sans` and `--font-mono` map to Geist Sans/Mono (Next.js default fonts).
- A custom keyframe animation `mesh-drift` and utility class `animate-mesh-drift` provide a dynamic mesh gradient background effect used by `DynamicBackground.tsx`.

## Responsive Strategy

- **Mobile-first Tailwind utilities**: breakpoints like `sm:` are used throughout components (e.g., `sm:px-6` in TopNav).
- **Fluid card sizing**: `Deck.module.css` computes card width from viewport height using CSS variables (`--max-card-height`, `--card-width-from-height`, `--actual-card-width`) and applies `aspect-[3/4]` to keep proportions.
- **Touch/mobile UX**: `globals.css` includes a `@media (hover: none) and (pointer: coarse)` block that forces form controls to `16px` font size to prevent iOS Safari auto-zoom on focus.
- **Safe area insets**: `env(safe-area-inset-bottom)` is used for bottom controls on mobile devices.

## Animation & Motion

- **Framer Motion** (`framer-motion@^12`) is used for page/component transitions and gesture-driven animations.
- **CSS keyframes**: Custom animations include `mesh-drift` (background), `stampIn` (like/nope stamp overlay), and `floatUp` (emoji particle effects in `SwipeCard.module.css`).
- **Interactive states**: Cards use `cursor-grab` / `cursor-grabbing` and `transition: transform 220ms ease, opacity 220ms ease` for drag feedback.

## Component-Level Style Conventions

- Each component has a dedicated `.module.css` file colocated next to it.
- Styles reference globals via `@reference "../app/globals.css"` at the top of each module (e.g., `SwipeCard.module.css`, `Deck.module.css`, `TopNav.module.css`) so Tailwind theme tokens are available without importing.
- Utility classes are composed with Tailwind's `@apply` directive inside CSS rules (e.g., `.card { @apply relative w-full max-w-sm aspect-[3/4] rounded-xl ... }`), keeping class lists DRY while retaining module scoping.
- Semantic BEM-style class names are used within modules: `.container`, `.card`, `.innerContent`, `.overlay`, `.name`, `.stamp`, `.likeStamp`, `.nopeStamp`, `.particle`, etc.
- Z-index layering is explicit: cards stack at `z-index: 19` (stacked), `20` (active), `2147483647` (particle overlay); nav panel sits at `z-50`.

## Global Reset & Base Styles

`globals.css` provides minimal resets: `html, body { max-width: 100vw; overflow-x: hidden }`, `body` uses CSS variable-backed `background`/`color`/`font-family`, and `button { cursor: pointer }`. No heavy reset library is used.

## Assets

Static assets (logo, icons, sounds) live under `public/` and are served directly. SVGs include `contact.svg`, `cookie-bold-svgrepo-com.svg`, `file.svg`, `globe.svg`, `no_sort.svg`, `sort_asc.svg`, `sort_desc.svg`, `window.svg`. Images are loaded from Cloudflare R2 via Next.js `images.remotePatterns`.