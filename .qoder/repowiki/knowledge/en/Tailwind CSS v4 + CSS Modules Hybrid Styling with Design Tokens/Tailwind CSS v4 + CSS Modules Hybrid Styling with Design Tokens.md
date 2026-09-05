---
kind: frontend_style
name: Tailwind CSS v4 + CSS Modules Hybrid Styling with Design Tokens
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - src/app/layout.tsx
    - postcss.config.mjs
    - package.json
    - src/components/SwipeCard.module.css
    - src/components/TopNav.module.css
    - src/components/SwipeCard.tsx
    - src/components/TopNav.tsx
---

## System Overview

The app uses **Tailwind CSS v4** (via `@tailwindcss/postcss` and `tailwindcss: ^4`) as the primary styling system, combined with **CSS Modules** for component-scoped styles. There is no separate `tailwind.config.js` — configuration lives entirely in `src/app/globals.css` using Tailwind v4's new `@theme inline` directive.

## Core Style Architecture

### Global Theme & Design Tokens (`src/app/globals.css`)
- Imports Tailwind via `@import "tailwindcss"` (v4 syntax).
- Declares design tokens as CSS custom properties on `:root`: `--background`, `--foreground`, `--card-width`, `--mobile-form-control-font-size`, `--mobile-form-control-line-height`.
- Exposes them to Tailwind through `@theme inline { --color-background, --color-foreground, --font-sans, --font-mono }`, mapping to Geist Sans/Mono fonts loaded from `next/font/google` in `src/app/layout.tsx`.
- Defines a dark mode via `@media (prefers-color-scheme: dark)` that swaps background/foreground tokens.
- Sets global resets: `html, body` with `max-width: 100vw; overflow-x: hidden`, Arial/Helvetica sans-serif fallback font, and a `button { cursor: pointer }` baseline.
- Includes a mobile form control fix: prevents iOS Safari auto-zoom by forcing `font-size: 16px` on focused inputs/textareas/selects when `(hover: none) and (pointer: coarse)`.
- Provides a shared `@keyframes mesh-drift` animation used as a dynamic background utility class `.animate-mesh-drift`.

### Component-Level Styles (CSS Modules)
Components use CSS Modules alongside Tailwind utilities:
- `SwipeCard.module.css` — card layout, drag states, stamp overlays (like/nope), particle animations, and `@reference "../app/globals.css"` to access theme tokens.
- `TopNav.module.css` — fixed top navigation, glassmorphism panels (`backdrop-blur-xl`, `bg-white/30`), responsive menu panel transitions.
- `Deck.module.css`, `EmojiOverlay.module.css`, `ImageUpload.module.css` — similar pattern of scoped module styles referencing globals.

All modules use `@apply` directives to compose Tailwind utility classes inside CSS rules (e.g., `.card { @apply relative w-full max-w-sm aspect-[3/4] rounded-xl ... }`), mixing atomic utilities with semantic class names.

### Page-Level Styling
Page components under `src/app/[lang]/...` are styled primarily with **inline Tailwind utility classes directly in JSX** (e.g., `className="fixed inset-0 z-50 flex items-center justify-center p-4"`). No per-page CSS files were found — pages rely on the global token system and Tailwind utilities.

## Conventions Observed

1. **Dark mode is automatic** via `prefers-color-scheme: dark` media query — no JS toggle logic was found in the codebase.
2. **Design tokens flow through CSS variables**: colors and fonts are defined once in `globals.css` and consumed both by CSS custom properties and Tailwind's `@theme inline`.
3. **Component styles live next to components**: each complex UI piece has a sibling `.module.css` file imported as `styles` and applied via `styles.className`.
4. **Pages use utility-first JSX**: layout, spacing, typography, and color are expressed as `className="..."` strings with Tailwind classes rather than CSS modules.
5. **Glassmorphism aesthetic**: repeated use of `backdrop-blur-md/xl`, semi-transparent backgrounds (`bg-white/30`, `dark:bg-black/30`), and subtle borders (`border-white/20`) across nav and panels.
6. **Mobile-first considerations**: explicit touch-device handling (iOS zoom prevention), viewport-based swipe thresholds computed in JS (`PHONE_SWIPE_MAX_WIDTH_PX`), and `touch-none` on draggable cards.
7. **No external UI library** for components — all UI primitives (buttons, modals, badges, avatars) are built in-house under `src/components/`.
8. **Animations are centralized**: keyframes are declared in CSS files (`mesh-drift`, `stampIn`, `floatUp`) and reused via class names or inline style references.