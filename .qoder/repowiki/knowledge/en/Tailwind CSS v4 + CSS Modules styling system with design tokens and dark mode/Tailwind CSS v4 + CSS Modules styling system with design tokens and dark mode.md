---
kind: frontend_style
name: Tailwind CSS v4 + CSS Modules styling system with design tokens and dark mode
category: frontend_style
scope:
    - '**'
source_files:
    - postcss.config.mjs
    - src/app/globals.css
    - src/components/SwipeCard.module.css
    - src/components/Deck.module.css
    - src/components/TopNav.module.css
    - src/components/ImageUpload.module.css
    - src/components/LoadingCards.module.css
    - src/components/EmojiOverlay.module.css
    - src/components/ParallaxSwipeCard.module.css
    - src/components/PreviewDeck.module.css
    - package.json
---

## What system/approach is used

The app uses **Tailwind CSS v4** (via `@tailwindcss/postcss` in PostCSS) as its primary utility-first styling framework, combined with **CSS Modules** (`*.module.css`) for component-scoped styles. There is no separate Tailwind config file — configuration lives inline via the `@theme` directive in `src/app/globals.css`. The project also leverages **Framer Motion** (`framer-motion` dependency) for complex animations and transitions beyond what utilities provide.

## Key files and packages

- `postcss.config.mjs` — registers `@tailwindcss/postcss` plugin; no other plugins are configured.
- `package.json` — declares `tailwindcss: ^4` and `@tailwindcss/postcss: ^4` as dev dependencies; runtime deps include `framer-motion`, `three`, `recharts`.
- `src/app/globals.css` — single source of global styles: imports Tailwind, defines CSS custom properties for theming, sets up dark mode via `prefers-color-scheme`, and includes a mesh gradient keyframe animation.
- `src/components/*.module.css` — per-component scoped styles that use `@reference "../app/globals.css"` to access theme tokens and Tailwind utilities, then compose classes with `@apply`.
- `src/components/SwipeCard.tsx` — representative component showing the pattern: imports `styles from "./SwipeCard.module.css"` and composes class names via template literals like `` `${styles.card} ${isDragging ? styles.dragging : ""}` ``.

## Architecture and conventions

### Design tokens and theme
Global CSS variables act as the design token layer:
- `--background`, `--foreground` — light/dark color tokens switched via `@media (prefers-color-scheme: dark)`.
- `--card-width: min(90vw, 24rem)` — responsive card sizing token.
- `--mobile-form-control-font-size`, `--mobile-form-control-line-height` — iOS form control zoom prevention tokens.
- `--font-sans`, `--font-mono` — mapped to Geist font family via `@theme inline`.

These tokens are exposed through Tailwind's `@theme inline` block so they can be referenced as `bg-background`, `text-foreground`, etc., inside `@apply` blocks in CSS Modules.

### Dark mode strategy
Dark mode is purely automatic via `prefers-color-scheme: dark` media query — there is no manual toggle or JS-driven theme state. The same CSS variables are redefined under the media query to swap colors.

### Component styling pattern
Each UI component has a paired `.module.css` file that:
1. Starts with `@reference "../app/globals.css"` to import the Tailwind/Tailwind theme without emitting duplicate CSS.
2. Uses `@apply` to compose Tailwind utility classes into semantic class names (e.g., `.card { @apply relative w-full max-w-sm aspect-[3/4] rounded-xl select-none touch-none bg-white dark:bg-zinc-900 cursor-grab active:cursor-grabbing; }`).
3. Mixes in raw CSS for things utilities cannot express (keyframes, transforms, custom properties).

Components consume these via `import styles from "./X.module.css"` and concatenate strings with conditional class names.

### Responsive strategy
Responsive behavior is handled by Tailwind's built-in breakpoints (e.g., `sm:px-6`, `max-w-sm`) and CSS custom properties computed at layout time (e.g., `--actual-card-width: min(var(--card-width), var(--card-width-from-height))` in `Deck.module.css`). Mobile-specific fixes are applied via `@media (hover: none) and (pointer: coarse)` for iOS Safari form zoom prevention.

### Animation approach
Animations are split between:
- CSS keyframes defined in module files (`stampIn`, `floatUp`, `mesh-drift`) and composed via `@apply` where possible.
- Framer Motion for more complex motion logic (used alongside the CSS-based swipe mechanics).
- CSS custom properties driven by React state for performance-sensitive transforms (e.g., `--translate-x`, `--rotate`, `--opacity` passed inline and consumed via `transform: translate3d(...)`).

## Conventions and constraints

- **No `className="..."` string literals with Tailwind utilities in JSX** — all utility composition happens in CSS Modules via `@apply`; JSX only references module class names.
- **Every component stylesheet begins with `@reference "../app/globals.css"`** to ensure consistent access to the shared theme and avoid duplicated Tailwind output.
- **Colors are accessed through semantic tokens** (`bg-background`, `text-foreground`, `dark:bg-zinc-900`) rather than hardcoded hex values wherever possible; hardcoded colors appear only for brand accents (e.g., `#22c55e` for like stamp, `#ef4444` for nope stamp).
- **Dark mode is opt-out via OS preference only** — components must declare both light and dark variants explicitly using Tailwind's `dark:` prefix.
- **Mobile input zoom is prevented globally** by setting `font-size: 16px` on inputs/textareas/selects inside the coarse-pointer media query in `globals.css`.
- **Z-index layering follows a convention**: overlays use high z-indices (e.g., `z-40`, `z-50`, particle container `z-index: 2147483647`) to ensure modals and stamps render above content.