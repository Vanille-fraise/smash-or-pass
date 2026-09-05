---
kind: frontend_style
name: Tailwind CSS v4 + CSS Modules Styling with Dark Mode and Design Tokens
category: frontend_style
scope:
    - '**'
source_files:
    - postcss.config.mjs
    - package.json
    - src/app/globals.css
    - src/components/Deck.module.css
    - src/components/SwipeCard.module.css
    - src/components/LoadingCards.module.css
    - src/components/preview/ParallaxSwipeCard.module.css
    - next.config.ts
---

## What system/approach is used

The app uses **Tailwind CSS v4** (via `@tailwindcss/postcss` in PostCSS) as its primary utility-first styling framework, combined with **CSS Modules** for component-scoped styles. The project is a Next.js 16 application that leverages Tailwind's new `@import "tailwindcss"` directive and `@theme inline` block to define design tokens directly in `src/app/globals.css`. Components mix inline `className` strings (for layout/typography) with per-component `.module.css` files (for complex animations, transforms, and scoped state like `.dragging`).

## Key files and packages

- `postcss.config.mjs` — registers `@tailwindcss/postcss` plugin; no other PostCSS plugins are configured.
- `package.json` — declares `tailwindcss: ^4`, `@tailwindcss/postcss: ^4`, plus animation/motion libraries (`framer-motion`, `three`) and drag-and-drop (`@dnd-kit/*`).
- `src/app/globals.css` — single source of global styles: imports Tailwind, defines CSS custom properties (`--background`, `--foreground`, `--card-width`, `--mobile-form-control-font-size`, `--mobile-form-control-line-height`), exposes them via `@theme inline` for Tailwind theme access, sets dark-mode overrides through `prefers-color-scheme: dark`, applies base resets (`html`, `body`, `button` cursor), iOS form zoom prevention, and a global `mesh-drift` keyframe animation.
- Component CSS Modules:
  - `src/components/Deck.module.css` — card stack layout, sizing via CSS variables (`--max-card-height`, `--card-width-from-height`, `--actual-card-width`, `--stacked-card-scale`), empty states, control buttons, progress.
  - `src/components/SwipeCard.module.css` — swipeable card surface, image handling, overlay, stamp overlays (like/nope), particle effects, `floatUp` keyframes.
  - `src/components/LoadingCards.module.css` — loading skeleton slot contract with parent.
  - `src/components/preview/ParallaxSwipeCard.module.css` — parallax card body, canvas layer, Balatro-style soft shadow, stamps.
  - Additional modules: `EmojiOverlay.module.css`, `ImageUpload.module.css`, `TopNav.module.css`, `PreviewDeck.module.css`.
- `next.config.ts` — disables Next.js image optimization (`images.unoptimized: true`) so images render as-is from R2/Google sources.

## Architecture and conventions

1. **Global token layer**: All color and font tokens live in `globals.css` under `:root` and are exposed to Tailwind via `@theme inline`. This means components can use `bg-background`, `text-foreground`, `font-sans`, `font-mono` rather than hard-coded hex values.
2. **Dark mode strategy**: Two mechanisms coexist — native `prefers-color-scheme: dark` media queries in `globals.css` (and in some CSS Modules like `ParallaxSwipeCard.module.css`) toggle CSS variable values and class-based `dark:` variants. There is no explicit `dark` class toggler in the codebase; dark mode is driven by the OS preference.
3. **Component-scoped styles via CSS Modules**: Each visual component has a matching `.module.css` file imported alongside its `.tsx` counterpart. Styles use `@apply` to compose Tailwind utilities inside module rules (e.g., `@apply flex w-full h-full max-w-3xl ...`), keeping layout utilities centralized while allowing custom properties, `@keyframes`, and pseudo-state selectors (`.dragging`, `.grabbed`) at the module level.
4. **`@reference` directive**: Every CSS Module begins with `@reference "../app/globals.css"` (or equivalent path) so that `@apply` can reference classes defined in the global stylesheet without importing them into scope.
5. **Responsive strategy**: Purely utility-driven via Tailwind responsive prefixes (`sm:grid-cols-3`, `md:grid-cols-4`) and viewport units (`min(90vw, 24rem)`, `100dvh`). No media-query breakpoints are defined beyond the dark-mode query.
6. **Animation approach**: Custom `@keyframes` are declared in CSS Modules (`stampIn`, `floatUp`, `mesh-drift`) and applied via class names (`.stamping`, `.animate-mesh-drift`). Framer Motion is available as a dependency but the observed UI relies on CSS transitions/animations for drag/swipe feedback.
7. **Mobile considerations**: Global CSS includes an iOS Safari fix that forces `font-size: var(--mobile-form-control-font-size)` and `line-height` on inputs/textareas/selects when `pointer: coarse` to prevent auto-zoom.
8. **No external UI library**: The project does not import Shadcn, Radix, or similar component libraries; all UI primitives (buttons, modals, cards, badges) are built in-house using Tailwind + CSS Modules.

## Conventions and constraints

- **Utility composition over raw CSS**: Layout, spacing, typography, colors, and borders are expressed with Tailwind `@apply` chains inside CSS Modules; bespoke CSS is reserved for transforms, animations, and pseudo-states that cannot be expressed with utilities alone.
- **Design tokens must go through `globals.css`**: New colors, fonts, or semantic tokens should be added as CSS custom properties in `:root` and re-exposed via `@theme inline` so they become usable as Tailwind theme values.
- **Dark mode is preference-driven**: Changes to dark appearance should target both `prefers-color-scheme: dark` blocks and `dark:` Tailwind variants; there is no runtime theme switcher in the codebase.
- **Component CSS Modules must reference globals**: Every `.module.css` starts with `@reference "...globals.css"` to enable `@apply` against global classes.
- **Images are unoptimized**: `next.config.ts` sets `images.unoptimized: true`, meaning `<img>` tags render without Next.js automatic resizing/formatting — images are served directly from R2/Google URLs.
- **Consistent card aspect ratio**: Cards consistently use `aspect-[3/4]` across `SwipeCard.module.css`, `Deck.module.css`, and `LoadingCards.module.css`, establishing a shared visual contract between components.