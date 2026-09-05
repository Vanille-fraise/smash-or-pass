---
kind: frontend_style
name: Tailwind v4 + CSS Modules Styling with Design Tokens and Dark Mode
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - postcss.config.mjs
    - next.config.ts
    - src/components/SwipeCard.module.css
    - src/components/LoadingCards.module.css
    - src/components/TopNav.module.css
    - src/components/Deck.module.css
    - src/components/ImageUpload.module.css
    - src/components/EmojiOverlay.module.css
    - src/components/PreviewDeck.module.css
    - package.json
---

## System / Approach

The app uses **Next.js 16** with **Tailwind CSS v4** (via `@tailwindcss/postcss`) as the primary styling engine, combined with **CSS Modules** for component-scoped styles. There is no separate `tailwind.config.*` file — Tailwind v4's new configuration model is used directly inside CSS via `@import "tailwindcss"` and an inline `@theme` block.

A small set of design tokens is declared in `src/app/globals.css` under `:root` (`--background`, `--foreground`, `--card-width`, `--mobile-form-control-font-size`, `--mobile-form-control-line-height`) and re-exported into Tailwind's theme namespace via `@theme inline { --color-background, --color-foreground, --font-sans, --font-mono }`. This makes those variables available as `bg-background`, `text-foreground`, `font-sans`, etc., throughout the app.

Dark mode is handled automatically by Tailwind v4's built-in dark mode detection using the system `prefers-color-scheme` media query; a matching `@media (prefers-color-scheme: dark)` block overrides the root background/foreground tokens to `#0a0a0a` / `#ededed`. Components use the `dark:` variant (e.g. `dark:bg-zinc-900`, `dark:text-zinc-200`) to adapt.

## Key Files

- `src/app/globals.css` — single source of global styles, Tailwind import, `@theme` token definitions, base body/html resets, mobile form zoom prevention, and the shared `animate-mesh-drift` keyframes.
- `postcss.config.mjs` — registers only `@tailwindcss/postcss`; no other PostCSS plugins are used.
- `next.config.ts` — sets `images.unoptimized: true` and whitelists R2/Google image domains; no CSS-related Next config beyond that.
- Component CSS Modules under `src/components/*.module.css` — per-component scoped styles (see below).
- Page components under `src/app/[lang]/*` — use inline `className="..."` strings with Tailwind utility classes directly on JSX elements.

## Architecture & Conventions

1. **Global layer** (`globals.css`): declares design tokens, base typography/background, and one reusable animation (`animate-mesh-drift`).
2. **Component layer**: each interactive or visually complex component ships a paired `.module.css` file that:
   - Starts with `@reference "../app/globals.css";` so it can consume the global tokens/theme without importing them.
   - Uses Tailwind's `@apply` directive to compose utility classes into semantic class names (e.g. `.card { @apply relative w-full max-w-sm aspect-[3/4] rounded-xl ... }`).
   - Keeps layout, spacing, colors, and transitions declarative via utilities; custom `@keyframes` are defined locally when needed (e.g. `stampIn`, `floatUp`, `particleContainer`).
3. **Page/layout layer**: top-level page components (dashboard, edit, home, preview) style themselves with raw Tailwind utility strings in `className` props rather than modules — this keeps pages lightweight while reserving modules for reusable, stateful UI pieces.
4. **Responsive strategy**: responsive variants are applied through Tailwind's standard breakpoints (e.g. `sm:px-6`), and mobile-specific behavior is handled via `@media (hover: none) and (pointer: coarse)` in globals to prevent iOS Safari auto-zoom on inputs.
5. **Animation strategy**: motion-heavy interactions use a mix of CSS `@keyframes` (stamps, particles, mesh drift) and **Framer Motion** (`framer-motion` dependency) for gesture-driven animations; Three.js is used for 3D card visuals but styled via its own scene rather than CSS.

## Conventions & Constraints

- **Token-first**: brand colors and fonts go through CSS custom properties in `:root` and are surfaced to Tailwind via `@theme inline`; components should prefer `bg-background` / `text-foreground` over hard-coded hex values where possible.
- **Dark mode via `dark:` variant**: all themed components use Tailwind's `dark:` modifier consistently (e.g. `bg-white dark:bg-zinc-900`, `text-zinc-700 dark:text-zinc-200`). No manual JS-based theme toggle was found — dark mode follows the OS preference.
- **CSS Modules + `@apply`**: component styles live in `.module.css` files and compose Tailwind utilities through `@apply`; raw CSS properties are reserved for things utilities cannot express (e.g. `will-change: transform`, `z-index: 2147483647` for particle overlays, custom `border-width`/`padding` on stamps).
- **Scoped references**: every module starts with `@reference "../app/globals.css";` so it inherits the global theme without polluting the global scope.
- **Aspect ratio contract**: cards consistently use `aspect-[3/4]` across `SwipeCard`, `LoadingCards`, and dashboard thumbnails, establishing a fixed card shape contract.
- **Mobile input sizing**: a dedicated `@media (hover: none) and (pointer: coarse)` block forces `font-size: var(--mobile-form-control-font-size)` and `line-height: var(--mobile-form-control-line-height)` on inputs/textareas/selects to avoid iOS Safari zoom-on-focus.