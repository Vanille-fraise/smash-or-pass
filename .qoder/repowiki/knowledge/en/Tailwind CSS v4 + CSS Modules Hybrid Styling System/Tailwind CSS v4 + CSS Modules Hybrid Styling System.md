---
kind: frontend_style
name: Tailwind CSS v4 + CSS Modules Hybrid Styling System
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - postcss.config.mjs
    - package.json
    - src/app/layout.tsx
    - src/components/TopNav.module.css
    - src/components/SwipeCard.tsx
---

## What system/approach is used

The app uses **Tailwind CSS v4** (via `@tailwindcss/postcss` plugin) as its primary styling framework, combined with **CSS Modules** for component-scoped styles. There is no separate `tailwind.config.*` file — Tailwind v4 uses a zero-config approach where configuration lives in the CSS itself via `@theme` blocks and CSS custom properties.

Fonts are loaded via `next/font/google` (`Geist` and `Geist_Mono`) and exposed as CSS variables (`--font-geist-sans`, `--font-geist-mono`) that are mapped into Tailwind's design tokens through an `@theme inline` block in `globals.css`. This makes them available as `font-sans` and `font-mono` utility classes throughout the app.

## Key files and packages

- `src/app/globals.css` — Root stylesheet: imports Tailwind via `@import "tailwindcss"`, defines CSS custom properties for colors (`--background`, `--foreground`), card dimensions (`--card-width`), mobile form control sizing, and maps them into Tailwind's `@theme inline` token system. Also declares dark mode via `prefers-color-scheme: dark` media query and a global `animate-mesh-drift` keyframe animation.
- `postcss.config.mjs` — Registers only the `@tailwindcss/postcss` plugin; no other PostCSS plugins are configured.
- `package.json` — Declares `tailwindcss: ^4` and `@tailwindcss/postcss: ^4` as dev dependencies; runtime deps include `framer-motion` for animations and `@dnd-kit/*` for drag-and-drop/swipe interactions.
- `src/components/TopNav.module.css` — Example of CSS Modules using Tailwind utilities via `@apply` directives inside module-scoped rules (e.g., `.container { @apply pointer-events-none fixed inset-x-0 top-0 z-40 ... }`).
- `src/components/SwipeCard.tsx` — Heavily styled component that mixes CSS Modules (`styles.card`, `styles.overlay`, etc.) with inline React styles for dynamic values (drag transforms, rotation, opacity). Uses CSS custom properties (`--translate-x`, `--rotate`, `--opacity`) passed from JS to drive per-frame animations.
- `src/app/layout.tsx` — Applies `antialiased` globally and injects font variable classes on `<body>` so Tailwind can resolve `font-sans` / `font-mono`.

## Architecture and conventions

1. **Global design tokens live in CSS custom properties.** Colors, fonts, and layout constants are defined as `:root` variables and re-exported into Tailwind's theme via `@theme inline`. Dark mode is handled by overriding those same variables under `@media (prefers-color-scheme: dark)` — no explicit class-based dark mode toggle is present.
2. **Utility-first with `@apply` in modules.** Component CSS Modules predominantly compose Tailwind utilities through `@apply` rather than writing raw CSS declarations, keeping visual style close to the markup while retaining module scoping.
3. **Dynamic/per-frame styles use inline `style` props + CSS variables.** The swipe card computes transform/rotation/opacity per frame in JS and passes them as CSS custom properties (`--translate-x`, `--rotate`, `--opacity`) consumed by the CSS Module's transform rule. This avoids recalculating expensive CSS selectors during animation.
4. **Responsive strategy is breakpoint-driven via Tailwind utilities.** Breakpoints like `sm:` are used directly in `@apply` chains (e.g., `sm:px-6`). A JavaScript `matchMedia` check against `PHONE_SWIPE_MAX_WIDTH_PX` drives behavior-level differences (swipe thresholds, animation distances) rather than purely CSS-based responsive logic.
5. **No external UI component library.** All interactive elements (buttons, modals, nav, cards) are built from scratch in `src/components/` using Tailwind utilities and CSS Modules. No shadcn/ui, MUI, or similar library is referenced.
6. **Animations are split between CSS keyframes and Framer Motion.** Global decorative animations (e.g., mesh gradient drift) are declared as `@keyframes` in `globals.css`; gesture-driven motion (swipes, stamps, emoji overlays) relies on `framer-motion` and `@dnd-kit` for physics-based interactions.

## Conventions and constraints

- **Dark mode is automatic**, driven solely by the OS preference via `prefers-color-scheme: dark`; there is no user-facing toggle or `dark:` class strategy beyond what Tailwind v4 auto-generates from the `@theme` mapping.
- **All Tailwind configuration must go in CSS** (the `@theme inline` block in `globals.css`); no `tailwind.config.js/ts` file exists, which is enforced by the project structure.
- **Component styles should be scoped via CSS Modules** (`.module.css` files imported as `styles`) and composed with `@apply` against Tailwind utilities, as demonstrated in `TopNav.module.css`, `SwipeCard.module.css`, `Deck.module.css`, `EmojiOverlay.module.css`, `ImageUpload.module.css`, and `TopNav.module.css`.
- **Font families must be registered through `next/font/google` and exposed as CSS variables** so they can be referenced in the `@theme inline` block — this is the established pattern in `layout.tsx`.
- **Mobile form controls avoid iOS Safari auto-zoom** by setting a minimum `font-size: 16px` and `line-height: 1.5` on inputs/textareas/selects when `hover: none and pointer: coarse`, applied via a `:where(...)` selector in `globals.css`.