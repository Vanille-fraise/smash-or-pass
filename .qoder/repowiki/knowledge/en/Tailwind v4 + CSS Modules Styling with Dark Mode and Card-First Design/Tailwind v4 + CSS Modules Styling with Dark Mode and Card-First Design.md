---
kind: frontend_style
name: Tailwind v4 + CSS Modules Styling with Dark Mode and Card-First Design
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - postcss.config.mjs
    - package.json
    - src/app/layout.tsx
    - src/components/Deck.module.css
    - src/components/SwipeCard.module.css
    - src/components/layout/DashboardLayout.tsx
    - src/components/parallax/ParallaxCanvas.module.css
    - src/components/preview/PreviewDeck.module.css
    - src/components/preview/TuningPanel.module.css
---

## System / Approach

The frontend uses a **hybrid styling system** built on top of Next.js (v16) with:

- **Tailwind CSS v4** (`tailwindcss: ^4`, `@tailwindcss/postcss: ^4`) configured via `postcss.config.mjs` using the new `@tailwindcss/postcss` plugin.
- **CSS Modules** for component-scoped styles — every major UI component ships a matching `.module.css` file imported alongside its TSX counterpart (e.g. `SwipeCard.tsx` ↔ `SwipeCard.module.css`, `Deck.tsx` ↔ `Deck.module.css`, `TopNav.tsx` ↔ `TopNav.module.css`, `LoadingCards.tsx` ↔ `LoadingCards.module.css`, `EmojiContext.tsx` ↔ `EmojiOverlay.module.css`, `ImageUpload.tsx` ↔ `ImageUpload.module.css`, plus parallax/preview subfolders).
- **Global design tokens** declared in `src/app/globals.css` under `:root` custom properties (`--background`, `--foreground`, `--card-width`, `--mobile-form-control-font-size`, `--mobile-form-control-line-height`) and exposed to Tailwind via `@theme inline { --color-background, --color-foreground, --font-sans, --font-mono }`.
- **Dark mode** is handled automatically by Tailwind's `dark:` variant, driven by a `prefers-color-scheme: dark` media query that swaps root background/foreground variables.
- **Fonts**: Google Fonts `Geist` (sans) and `Geist_Mono` are loaded via `next/font/google` in `src/app/layout.tsx` and referenced as CSS variables `--font-geist-sans` / `--font-geist-mono`, then mapped into Tailwind's theme.
- **Animation utilities**: a custom `mesh-drift` keyframe animation and `.animate-mesh-drift` utility class live in `globals.css`; card swipe animations use per-component `@keyframes` (e.g. `stampIn`, `floatUp`).
- **3D visual effects** are rendered outside CSS: Three.js (`three: ^0.185.1`) drives the parallax canvas (`src/components/parallax/ParallaxCanvas.tsx`), while `framer-motion` (`^12.23.26`) handles motion elsewhere; CSS only provides container layout and transitions.

## Key Files

| File | Role |
|---|---|
| `src/app/globals.css` | Global Tailwind import, CSS custom properties, dark-mode overrides, base HTML/body rules, mesh-gradient animation |
| `postcss.config.mjs` | Tailwind v4 PostCSS plugin configuration |
| `package.json` | Declares `tailwindcss: ^4`, `@tailwindcss/postcss: ^4`, `framer-motion`, `three`, `next: 16.0.10` |
| `src/app/layout.tsx` | Loads Geist fonts, applies `antialiased`, mounts global `LoaderProvider` |
| `src/components/Deck.module.css` | Card stack layout, responsive card sizing via CSS vars, empty-state and control button styles |
| `src/components/SwipeCard.module.css` | Card surface, hover-tilt perspective, like/nope stamp overlays, particle animations |
| `src/components/layout/DashboardLayout.tsx` | Sidebar layout using Tailwind utility classes directly (no module CSS) |
| `src/components/parallax/ParallaxCanvas.module.css` | Canvas overlay styles for the Three.js scene |
| `src/components/preview/*.module.css` | Preview deck and tuning panel styling |

## Architecture & Conventions

1. **Component-scoped CSS modules + shared Tailwind utilities.** Components compose small Tailwind utility chains (e.g. `@apply flex w-full h-full max-w-3xl flex-col items-center justify-center gap-2 py-2`) inside their `.module.css` files rather than scattering utility classes across JSX. This keeps per-component layout readable while reusing Tailwind's spacing/color system.

2. **Design tokens flow through CSS custom properties.** The root `--background` / `--foreground` variables are mirrored into Tailwind's theme via `@theme inline`, so `bg-background` / `text-foreground` work everywhere. New tokens should be added to `:root` and registered in `@theme inline`.

3. **Responsive strategy is mobile-first with CSS variables and media queries.** Card width is computed from viewport height (`calc(100dvh - var(--navbar-height, 68px) - 160px)`), and form controls auto-scale on touch devices via a `@media (hover: none) and (pointer: coarse)` block that sets `--mobile-form-control-font-size` / `line-height`. A `PHONE_SWIPE_MAX_WIDTH_PX` constant drives JS-side sidebar behavior.

4. **Consistent z-index layering for interactive cards.** Stacked cards use explicit `z-index: 19` / `20` ordering; particle overlays use `z-index: 2147483647` (max int). Controls sit above the card stack at `z-index: 20`.

5. **Dark mode is automatic via `prefers-color-scheme`.** No manual toggle is implemented; `globals.css` flips root colors under the media query, and components rely on Tailwind's `dark:` variants (e.g. `dark:border-zinc-700`, `dark:bg-zinc-900`).

6. **No external UI kit.** All buttons, inputs, modals, badges, etc. are hand-built with Tailwind utility classes — there is no shadcn, MUI, or similar library. Even icons are inline SVGs (see DashboardLayout's arrow toggle).

## Conventions & Constraints

- **Every component gets a sibling `.module.css`** — the pattern is consistent across all UI components in `src/components/` and its subfolders (`parallax/`, `preview/`).
- **Tailwind v4 syntax** is used exclusively: `@import "tailwindcss"` in globals, `@apply` directives inside CSS modules, and `@theme inline` for token registration. There is no `tailwind.config.*` file (v4 style-driven config).
- **Colors are scoped to semantic tokens** (`background`, `foreground`, plus zinc palette via Tailwind) — ad-hoc hex values appear only in special cases like the like/nope stamp borders (`#22c55e`, `#ef4444`).
- **Typography defaults to Arial/Helvetica/sans-serif** on `body`, with Geist variables available for components that opt in via Tailwind's `font-sans` / `font-mono`.
- **Images are served unoptimized** (`images.unoptimized: true` in `next.config.ts`) because they come from Cloudflare R2 and Google user content, which are whitelisted via `remotePatterns`.
- **Mobile form UX**: input/textarea/select elements get a minimum 16px font size on coarse-pointer devices to prevent iOS Safari zoom-on-focus.
- **Animations are kept in CSS modules** (per-component `@keyframes`) rather than centralized, except for the global mesh-drift background animation.