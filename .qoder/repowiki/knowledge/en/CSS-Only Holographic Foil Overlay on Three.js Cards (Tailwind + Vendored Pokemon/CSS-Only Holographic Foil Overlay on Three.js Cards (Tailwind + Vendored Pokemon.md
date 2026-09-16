---
kind: frontend_style
name: CSS-Only Holographic Foil Overlay on Three.js Cards (Tailwind + Vendored Pokemon-Cards-CSS)
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/layout.tsx
    - src/app/globals.css
    - postcss.config.mjs
    - src/styles/foil/base.css
    - src/styles/foil/cards.css
    - src/styles/foil-overrides.css
    - src/styles/foil/reverse-holo.css
    - src/styles/foil/regular-holo.css
    - src/styles/foil/cosmos-holo.css
    - src/styles/foil/v-max.css
    - src/styles/foil/trainer-gallery-secret-rare.css
    - src/styles/foil/swsh-pikachu.css
---

## What system/approach is used

The frontend styling strategy is a hybrid of two layers:

1. **App UI layer** — Tailwind CSS v4 via `@tailwindcss/postcss` in `postcss.config.mjs`, imported through `src/app/globals.css` with `@import "tailwindcss"`. Global design tokens are declared as CSS custom properties (`--background`, `--foreground`, `--card-width`) and exposed to Tailwind via an `@theme inline { --color-background, --color-foreground, --font-sans, --font-mono }` block. Fonts are loaded at build time with Next.js `next/font/google` (`Geist` and `Geist_Mono`) and attached as CSS variables on `<body className="... antialiased">`. Dark mode is handled purely via a `prefers-color-scheme: dark` media query that redefines the root color tokens.

2. **Card foil layer** — A vendored copy of the MIT-licensed [simeydotme/pokemon-cards-css](https://github.com/simeydotme/pokemon-cards-css) library, placed under `src/styles/foil/`. The original flat `.card > .card__translater > .card__rotator > .card__front` DOM is not used; instead the app renders a flattened `.foil-root` overlay inside each already-tilting Three.js card body. A dedicated `src/styles/foil-overrides.css` file is imported **last** (see `src/app/layout.tsx`) so it wins over the vendored rules at equal specificity. It supplies default dynamic CSS variables (`--pointer-x`, `--rotate-x`, `--clip-*`, etc.), neutralizes stacking-context transforms from the base styles, opens all frame clips to full-face (`inset(0)`), and adds a `.foil-cutout` class path for silhouette masking.

Each Pokémon rarity / edition gets its own stylesheet under `src/styles/foil/` (e.g. `reverse-holo.css`, `regular-holo.css`, `cosmos-holo.css`, `v-max.css`, `trainer-gallery-secret-rare.css`, `swsh-pikachu.css`). They are all explicitly imported in `src/app/layout.tsx` in a fixed order that mirrors the upstream `index.html`, ensuring per-foil selectors resolve by source order.

## Key files and packages

- `src/app/layout.tsx` — central import point for every foil stylesheet and font variable setup.
- `src/app/globals.css` — Tailwind entry, global CSS variables, dark-mode theme, mesh-gradient animation keyframes.
- `postcss.config.mjs` — registers `@tailwindcss/postcss` (Tailwind v4).
- `src/styles/foil/base.css` — core `.card` skeleton, 3D transform stack, shine/glare layers, sunpillar palette, aspect ratio, glow colors per type.
- `src/styles/foil/cards.css` — shared clip-path polygons, grain/glitter textures, foil color palette.
- `src/styles/foil-overrides.css` — adaptation layer that makes the flat `.foil-root` overlay blend correctly with the Three.js parallax artwork beneath it.
- Per-edition sheets under `src/styles/foil/` — one file per rarity/edition defining the specific `background-image`, `mix-blend-mode`, `filter`, and `clip-path` values.
- `public/foil/img/` — static assets referenced by the foil styles (`grain.webp`, `glitter.png`).
- `package.json` — declares `tailwindcss ^4` and `@tailwindcss/postcss ^4` as dev dependencies; no CSS-in-JS or component-library runtime dependency.

## Architecture and conventions

- **Layered imports**: `globals.css` → `base.css` → `cards.css` → per-foil sheets → `foil-overrides.css`. The comment in `layout.tsx` documents that this order must match the upstream repo so overlapping selectors resolve predictably.
- **Design tokens via CSS custom properties**: Card geometry (`--card-aspect`, `--card-radius`), glow colors per type (`.card.water`, `.card.fire`, …), sunpillar palette (`--sunpillar-1..6`), and per-foil brightness (`--foil-brightness`) are all driven by CSS variables set on `.card` or `:root`. Runtime tilt state is written into the same variables (`--pointer-x`, `--rotate-x`, `--translate-x`, `--card-scale`, …) by the Three.js tilt loop, keeping the visual layer decoupled from animation logic.
- **Rarity-driven selection**: Each foil sheet targets cards via `[data-rarity$=...]` attribute selectors (e.g. `data-rarity$="reverse holo"`, `data-rarity="rare holo cosmos"`) combined with `data-subtypes^=` and `data-supertype=` for stage/trainer variants. This means new editions are added by dropping a new CSS file rather than editing JS.
- **Full-face vs framed foils**: The original library uses Pokemon-card-shaped frames defined by `--clip`, `--clip-stage`, `--clip-trainer` in `cards.css`. The overrides reset these to `inset(0)` so the foil covers the entire card face, matching the app's rounded-xl deck cards.
- **Cutout masking**: For subjects with irregular silhouettes, the `.foil-root.foil-cutout` path applies a `var(--card-mask)` mask image with `mask-size: contain` to align the foil exactly with the rendered subject.
- **Dark mode**: Only the app chrome uses dark mode (via `prefers-color-scheme`); the foil layer itself is theme-agnostic and relies on the underlying artwork plus `mix-blend-mode: color-dodge` / `overlay`.

## Conventions and constraints

- **Do not modify the vendored foil files directly** — they are treated as a drop-in copy of simeydotme/pokemon-cards-css. New editions should be added as new files under `src/styles/foil/` and imported in `layout.tsx`; changes to existing behavior go in `foil-overrides.css`.
- **Import order matters**: The explicit ordered imports in `layout.tsx` must stay synchronized with the upstream library because selector precedence is resolved by source order, not by filename.
- **Foil must stay outside any stacking context**: `foil-overrides.css` explicitly sets `transform: none`, `transform-style: flat`, `will-change: auto`, and `z-index: auto` on `.foil-root` so the shine/glare blend against the sibling parallax canvas rather than being trapped in a local stacking context.
- **Per-foil targeting uses data attributes**: Add a new foil by creating a stylesheet that selects `.card[data-rarity="..."]` or `.card[data-rarity$="..."]`; do not introduce new class names on the card element.
- **Global UI uses Tailwind utility classes only**: Components compose layout, spacing, typography, and color via Tailwind classes (e.g. `text-zinc-900 dark:text-white`, `rounded-md`, `space-y-4`); there is no separate component-level CSS module for the app chrome beyond the card foil layer.