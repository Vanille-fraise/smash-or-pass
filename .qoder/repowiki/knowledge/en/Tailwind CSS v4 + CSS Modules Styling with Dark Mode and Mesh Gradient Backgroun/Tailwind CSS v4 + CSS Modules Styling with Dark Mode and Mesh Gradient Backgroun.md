---
kind: frontend_style
name: Tailwind CSS v4 + CSS Modules Styling with Dark Mode and Mesh Gradient Backgrounds
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - postcss.config.mjs
    - package.json
    - next.config.ts
    - src/components/SwipeCard.module.css
    - src/components/LoadingCards.module.css
    - src/components/DynamicBackground.tsx
    - src/app/[lang]/dashboard/page.tsx
---

## What system/approach is used

The project uses **Tailwind CSS v4** (via `@tailwindcss/postcss` in PostCSS) as the primary styling framework, combined with **CSS Modules** for component-scoped styles. The build pipeline is configured through `postcss.config.mjs`, which registers only the Tailwind v4 plugin — there is no separate `tailwind.config.js` file; configuration lives inline via the `@theme` directive.

Key libraries supporting the visual layer:
- **framer-motion** (`^12`) for motion/animation primitives
- **three** (`^0.185`) for 3D effects
- **colorthief** (`^2.6`) to extract dominant colors from images for dynamic theming
- **@dnd-kit** suite for drag-and-drop/swipe interactions that drive visual feedback

## Key files and packages

- `src/app/globals.css` — global stylesheet: imports Tailwind via `@import "tailwindcss"`, defines CSS custom properties for background/foreground, declares the `@theme inline` block mapping design tokens, sets dark mode via `prefers-color-scheme`, and defines a shared `mesh-drift` keyframe animation.
- `package.json` — declares `tailwindcss: ^4` and `@tailwindcss/postcss: ^4` as devDependencies; Next.js 16 + React 19 runtime.
- `postcss.config.mjs` — minimal PostCSS config registering only the Tailwind v4 PostCSS plugin.
- `next.config.ts` — image optimization disabled (`unoptimized: true`) so images render directly from R2/Google URLs without Next.js processing.
- Component-scoped CSS modules under `src/components/`: `SwipeCard.module.css`, `LoadingCards.module.css`, `PreviewDeck.module.css`, `EmojiOverlay.module.css`, `ImageUpload.module.css`, `TopNav.module.css`, `Deck.module.css`, `ParallaxSwipeCard.module.css`.
- `src/components/DynamicBackground.tsx` — client component that builds multi-layer radial gradients at runtime based on extracted image colors.

## Architecture and conventions

### Design tokens
Tokens are declared once in `globals.css` using CSS custom properties and exposed via Tailwind's `@theme inline` block:
- `--background`, `--foreground` — theme colors that flip between light (`#ffffff` / `#171717`) and dark (`#0a0a0a` / `#ededed`) via `prefers-color-scheme`.
- `--font-sans`, `--font-mono` — mapped to Geist fonts.
- `--card-width`, `--mobile-form-control-font-size`, `--mobile-form-control-line-height` — layout and mobile UX tokens.

Components reference these tokens through Tailwind utilities like `bg-background`, `text-foreground`, `font-sans`, etc., rather than hard-coded hex values.

### Global vs component styles
- **Global styles** (`globals.css`) handle base resets (`html`, `body` max-width/overflow), default button cursor, iOS form zoom prevention via `@media (hover: none) and (pointer: coarse)`, and the shared `animate-mesh-drift` keyframe.
- **Component styles** use CSS Modules (`.module.css`) with `@reference "../app/globals.css"` to access global tokens/animations while keeping class names scoped. Within modules, utility classes are composed via Tailwind's `@apply` directive (e.g., `.card { @apply relative w-full max-w-sm aspect-[3/4] rounded-xl ... }`).
- **Inline className strings** are used throughout page components (e.g., `dashboard/page.tsx`) for one-off layouts, mixing Tailwind utilities directly in JSX.

### Color and theming strategy
- Default palette is zinc-based (`zinc-100` through `zinc-950`) with semantic accents (`emerald-400` for verified states, `green-500`/`red-500` for swipe stamps).
- Dark mode is automatic via `prefers-color-scheme: dark`; many components apply both light and dark variants (e.g., `bg-white dark:bg-zinc-900`).
- Dynamic per-image theming: `DynamicBackground.tsx` uses `colorthief` to extract up to 3 dominant colors from an image and composes a multi-layer radial gradient mesh with configurable opacity, blur, and ellipse sizes. Playback rate of the mesh drift animation scales with swipe velocity.

### Animation approach
- Shared keyframes live in `globals.css` (`mesh-drift`, 40s ease-in-out infinite).
- Component-specific animations live in their CSS modules: stamp-in effect for swipe decisions (`stampIn`), particle float-up (`floatUp`), and card transitions (`transform 220ms ease, opacity 220ms ease`).
- Framer Motion is available but not heavily referenced in the snippets examined; most motion is CSS-driven.

### Responsive strategy
- Mobile-first responsive breakpoints via Tailwind utilities (`sm:grid-cols-3 md:grid-cols-4`, `max-w-sm`, `w-full`).
- Touch-specific behavior: `touch-none` on cards to prevent scroll interference during swipe; iOS form zoom prevention via media query in globals.
- Card dimensions use `aspect-[3/4]` ratio to maintain consistent proportions across devices.

## Conventions and constraints

- **No `tailwind.config.js`**: All customization goes through `@theme inline` in `globals.css` and CSS variables — this is enforced by the absence of any config file and the presence of the `@theme` block.
- **Tailwind v4 syntax**: Uses `@import "tailwindcss"` (v4 style) instead of the older `@tailwind base/components/utilities` directives.
- **CSS Modules for complex components**: Any component with multiple interdependent styles (cards, overlays, uploads, navigation) gets a `.module.css` file and references globals via `@reference`.
- **Dark mode via `prefers-color-scheme`**: No JS toggle; themes switch automatically based on OS preference, with explicit `dark:` variants applied in components.
- **Zinc color scale as default palette**: Most UI elements use `zinc-*` shades for surfaces, borders, and text, reserving accent colors for semantic states.
- **Images unoptimized**: `next.config.ts` sets `images.unoptimized = true`, meaning `<img>` tags render raw URLs (from R2 or Google) without Next Image optimization — this is a deliberate constraint for serving preprocessed assets.
- **Mobile form control sizing**: A dedicated media query forces minimum font size and line height on touch devices to prevent iOS Safari auto-zoom, applied globally via CSS variables.