---
kind: frontend_style
name: Tailwind CSS v4 + CSS Modules styling system with dark mode and design tokens
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - src/app/layout.tsx
    - postcss.config.mjs
    - src/components/SwipeCard.module.css
    - src/components/Deck.module.css
    - src/components/TopNav.module.css
    - src/components/ImageUpload.module.css
    - src/components/ParallaxCanvas.module.css
    - src/components/PreviewDeck.module.css
    - src/components/ParallaxSwipeCard.module.css
    - package.json
---

## Styling approach

The Smash-or-Pass frontend uses **Tailwind CSS v4** (via `@tailwindcss/postcss` in `postcss.config.mjs`) as the primary styling framework, combined with per-component **CSS Modules** for complex component-level styles. There is no global stylesheet beyond a small `globals.css`; most visual composition happens through utility classes applied directly in JSX (`className="..."`) and scoped module files.

## Design tokens and theme

- Tokens are defined as CSS custom properties in `src/app/globals.css` under `:root`: `--background`, `--foreground`, `--card-width`, `--mobile-form-control-font-size`, `--mobile-form-control-line-height`.
- Tailwind's new `@theme inline` block maps those variables to Tailwind design tokens (`--color-background`, `--color-foreground`, `--font-sans`, `--font-mono`), so components can use semantic color names like `bg-background` / `text-foreground` instead of hardcoded hex values.
- Fonts are loaded via Next.js `next/font/google` (`Geist` and `Geist_Mono`) and exposed as CSS variables `--font-geist-sans` / `--font-geist-mono`, then referenced from `globals.css`.
- A single `animate-mesh-drift` keyframe animation is defined globally for background effects.

## Dark mode strategy

Dark mode is implemented via a `prefers-color-scheme` media query in `globals.css` that swaps `--background` and `--foreground`. Components consistently pair light/dark variants using Tailwind's `dark:` prefix (e.g., `bg-white dark:bg-zinc-900`, `text-zinc-700 dark:text-zinc-200`). No runtime theme toggle exists — the OS preference drives the palette.

## Component styling conventions

- **Inline utilities**: Layout, spacing, typography, colors, and responsive behavior are expressed as long `className` strings in JSX (e.g., `AuthModal.tsx` uses `mb-6 text-center text-2xl font-bold text-zinc-900 dark:text-white space-y-4 rounded-md border border-zinc-300 px-3 py-2 ...`).
- **CSS Modules for complex state/animation**: Files like `SwipeCard.module.css`, `Deck.module.css`, `TopNav.module.css`, `LoadingCards.module.css`, `ParallaxCanvas.module.css`, `EmojiOverlay.module.css`, `ImageUpload.module.css`, and preview-scoped modules hold component-specific rules, animations (`stampIn`, `floatUp`, `mesh-drift`), and pseudo-state hooks (e.g., `.card.dragging { transition: none }`). These files import Tailwind via `@reference "../app/globals.css"` and compose with `@apply` directives.
- **Motion library**: Visual transitions and gestures rely on `framer-motion` (declared in `package.json`) rather than pure CSS transitions, especially for swipe interactions.
- **3D/parallax visuals**: The parallax card uses `three` (a WebGL library) alongside CSS modules for canvas overlay styling.

## Responsive strategy

- Mobile-first Tailwind utilities plus a `max-w-sm` cap on cards.
- Card sizing is computed via CSS variables (`--card-width-from-height`, `--actual-card-width`) derived from viewport height (`100dvh`) minus navbar and controls, ensuring cards fill available vertical space while preserving aspect ratio.
- iOS Safari auto-zoom prevention is handled in `globals.css` via a `@media (hover: none) and (pointer: coarse)` block that forces form inputs to `16px` font size.
- Safe area padding is respected with `env(safe-area-inset-bottom)` in the deck controls.

## Key files

- `src/app/globals.css` — root tokens, fonts, dark-mode overrides, global keyframes.
- `src/app/layout.tsx` — injects Geist font variables into `<body>`.
- `postcss.config.mjs` — registers `@tailwindcss/postcss` plugin.
- `src/components/SwipeCard.module.css` — core swipe card styling, stamp animations, particle effects.
- `src/components/Deck.module.css` — card stack layout, sizing math, empty states, control buttons.
- `src/components/TopNav.module.css` — glassmorphism navigation with backdrop blur.
- `src/components/ImageUpload.module.css` — upload zone and error states.
- `src/components/ParallaxCanvas.module.css` — Three.js canvas overlay styles.
- `src/components/PreviewDeck.module.css` / `ParallaxSwipeCard.module.css` — preview-specific overrides.
- `package.json` — declares `tailwindcss ^4`, `@tailwindcss/postcss ^4`, `framer-motion`, `three`, `@dnd-kit/*`.