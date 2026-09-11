---
kind: frontend_style
name: Tailwind CSS v4 + Scoped Module CSS with Dark Mode Design Tokens
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - postcss.config.mjs
    - next.config.ts
    - src/components/SwipeCard.module.css
    - src/components/LoadingCards.module.css
    - src/components/Deck.module.css
    - src/components/preview/TuningPanel.module.css
    - src/components/preview/ParallaxSwipeCard.module.css
    - src/components/parallax/ParallaxCanvas.module.css
    - src/components/EmojiOverlay.module.css
    - src/components/ImageUpload.module.css
    - src/components/TopNav.module.css
---

## System / Approach

The project uses **Next.js App Router** with **Tailwind CSS v4** (via `@tailwindcss/postcss` in `postcss.config.mjs`) as the primary styling framework. Styling is split between two complementary approaches:

1. **Utility-first Tailwind classes** applied directly in JSX via `className`, used for layout, spacing, typography, color, and responsive breakpoints across pages (`src/app/[lang]/...`) and components.
2. **Scoped CSS Modules** (`.module.css`) for complex component-level styles — animations, transforms, keyframes, pseudo-states, and cross-component visual composition — co-located next to their React components under `src/components/`.

There is no third-party UI library (no shadcn, MUI, Radix UI, etc.); all visual components are built from scratch using Tailwind utilities plus hand-written CSS modules.

## Key Files

- `src/app/globals.css` — single global stylesheet that imports Tailwind (`@import "tailwindcss"`), declares design tokens via CSS custom properties, and defines a dark-mode override.
- `postcss.config.mjs` — registers the Tailwind v4 PostCSS plugin (`@tailwindcss/postcss`).
- `next.config.ts` — disables Next image optimization (`images.unoptimized: true`) and whitelists remote image hosts; no Tailwind config file exists, so configuration lives in `globals.css`.
- Per-component CSS modules: `LoadingCards.module.css`, `SwipeCard.module.css`, `Deck.module.css`, `ParallaxCanvas.module.css`, `PreviewDeck.module.css`, `TuningPanel.module.css`, `EmojiOverlay.module.css`, `ImageUpload.module.css`, `TopNav.module.css`, `ParallaxSwipeCard.module.css`.

## Architecture & Conventions

### Design tokens
Global tokens are declared as CSS custom properties on `:root`:
- `--background`, `--foreground` — base theme colors.
- `--card-width: min(90vw, 24rem)` — shared card sizing token.
- `--mobile-form-control-font-size`, `--mobile-form-control-line-height` — iOS zoom-prevention tokens.

These are exposed to Tailwind through an `@theme inline { --color-background, --color-foreground }` block, allowing utility classes like `bg-background` / `text-foreground` while keeping the actual values in one place.

### Dark mode
Dark mode is handled by a `@media (prefers-color-scheme: dark)` block that reassigns `--background` and `--foreground`. Components then use Tailwind's `dark:` variant (e.g., `dark:bg-zinc-900`, `dark:text-zinc-200`) to style per-element overrides. There is no manual theme toggle — it follows the OS preference.

### Global resets
`globals.css` sets `html, body { max-width: 100vw; overflow-x: hidden; }`, applies the CSS variables as `background` / `color`, forces `font-family: Arial, Helvetica, sans-serif`, and adds a `button { cursor: pointer }` reset. A mobile-specific media query prevents iOS Safari auto-zoom on focused inputs by setting a minimum 16px font size.

### Animation strategy
Animations live in CSS modules alongside their components:
- `SwipeCard.module.css` defines `stampIn`, `floatUp` keyframes and `.stamping` / `.particle` classes for like/nope stamp and emoji particle effects.
- `LoadingCards.module.css` and `Deck.module.css` use `will-change: transform` and CSS custom properties (e.g., `--stacked-card-scale`, `--actual-card-width`) for performant GPU-accelerated motion.
- `globals.css` includes a site-wide `mesh-drift` keyframe animation.

### Layout & responsive patterns
- Card dimensions are computed with CSS custom properties and `calc()` (e.g., `--max-card-height: calc(100dvh - var(--navbar-height, 68px) - 160px)` in `Deck.module.css`) rather than JS-driven sizing.
- Responsive grids use Tailwind's `sm:grid-cols-*` breakpoints (e.g., `grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4`).
- Safe-area padding uses `env(safe-area-inset-bottom)` in `Deck.module.css` for mobile notch support.

### Component-scoped styling convention
Every major interactive component has a colocated `.module.css` file that:
- Starts with `@reference "../app/globals.css"` (or relative path) to import globals without polluting the module scope.
- Uses Tailwind `@apply` directives inside CSS rules to compose utilities into semantic class names (e.g., `.card { @apply relative w-full max-w-sm aspect-[3/4] rounded-xl ... }`).
- Keeps keyframes, transforms, and complex stateful styles (dragging, stacking, parallax) out of JSX `className` strings.

### Color palette
The palette is centered on Tailwind's zinc scale for neutrals (`zinc-50` through `zinc-950`) with accent colors `green-500` (#22c55e) for "like" actions and `red-500` (#ef4444) for "nope" actions. Custom hex literals appear only for stamp borders/backgrounds in `SwipeCard.module.css`; everywhere else relies on Tailwind's named colors.

## Conventions & Constraints

- **No Tailwind config file**: All Tailwind configuration is done inline via `@theme` in `globals.css`; there is no `tailwind.config.js/ts`.
- **CSS Modules + Tailwind coexistence**: Components mix inline `className="..."` Tailwind utilities (for quick layout/spacing) with scoped `.module.css` files (for animations, transforms, and complex state). The `@reference` directive is used to import globals into modules.
- **Dark mode is automatic**: No theme-toggle logic exists; dark mode is driven entirely by `prefers-color-scheme` and `dark:` variants.
- **Mobile-first form behavior**: Inputs avoid iOS zoom via the `--mobile-form-control-font-size` / `line-height` tokens guarded by `@media (hover: none) and (pointer: coarse)`.
- **Performance-oriented motion**: Heavy transforms use `will-change: transform` and CSS custom properties for values updated per frame; images are marked `loading="lazy"` where appropriate.
- **Consistent card aspect ratio**: Cards consistently use `aspect-[3/4]` throughout the codebase.