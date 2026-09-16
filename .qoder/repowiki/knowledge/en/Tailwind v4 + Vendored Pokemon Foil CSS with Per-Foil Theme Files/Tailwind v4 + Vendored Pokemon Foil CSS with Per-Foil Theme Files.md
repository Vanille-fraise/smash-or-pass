---
kind: frontend_style
name: Tailwind v4 + Vendored Pokemon Foil CSS with Per-Foil Theme Files
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - src/app/layout.tsx
    - src/styles/foil/base.css
    - src/styles/foil/cards.css
    - src/styles/foil-overrides.css
    - src/styles/foil/cosmos-holo.css
    - src/styles/foil/reverse-holo.css
    - src/styles/foil/regular-holo.css
    - src/styles/foil/secret-rare.css
    - src/styles/foil/trainer-gallery-secret-rare.css
    - src/styles/foil/shiny-vmax.css
    - src/styles/foil/swsh-pikachu.css
    - postcss.config.mjs
    - next.config.ts
    - package.json
---

## What system/approach is used

The app uses **Tailwind CSS v4** (via `@tailwindcss/postcss` and `tailwindcss: ^4`) as its primary styling framework, imported in `src/app/globals.css` with the `@import "tailwindcss"` directive. Design tokens are declared inline via Tailwind's new `@theme inline` block, mapping CSS custom properties (`--background`, `--foreground`, `--font-sans`, `--font-mono`) to Tailwind's color and font namespaces.

For card visuals the project **vendors the MIT-licensed `simeydotme/pokemon-cards-css` stylesheet** under `src/styles/foil/`. The base card layout, 3D tilt/shine/glare effects, and per-rarity foil themes (regular holo, reverse holo, cosmos holo, secret rare, shiny-vmax, etc.) are kept as separate `.css` files and imported in a fixed order in `src/app/layout.tsx` so selector specificity resolves identically to the upstream source.

A custom `src/styles/foil-overrides.css` adapts the vendored flat DOM into the app's own 3D tilting card body — it seeds dynamic CSS variables, opens frame clips to full-face art, resets stacking contexts so the shine blends against the parallax canvas, and adds silhouette masking for cutout subjects.

## Key files and packages

- `src/app/globals.css` — Tailwind import, root design tokens, dark-mode theme, global typography and mesh-gradient animation.
- `src/app/layout.tsx` — imports Geist fonts and the full ordered set of vendored foil stylesheets plus the overrides file.
- `src/styles/foil/base.css` — core card CSS variables (`--card-aspect`, `--card-radius`, `--card-edge`, `--card-back`, `--card-glow`, sunpillar palette), 3D transform layers (`.card`, `.card__translater`, `.card__rotator`), shine/glare/mask rules.
- `src/styles/foil/cards.css` — shared card assets and clip-path variables (`--clip`, `--clip-stage`, `--clip-trainer`, `--clip-borders`).
- `src/styles/foil/*.css` — one file per rarity/theme (e.g. `cosmos-holo.css`, `secret-rare.css`, `trainer-gallery-secret-rare.css`, `shiny-vmax.css`, `swsh-pikachu.css`), each defining foil-specific gradients, masks, and colors.
- `src/styles/foil-overrides.css` — repo-specific adaptation layer that neutralizes stacking context, sets full-face clips, and wires up cutout masking.
- `postcss.config.mjs` — registers `@tailwindcss/postcss` plugin.
- `next.config.ts` — disables Next image optimization (`images.unoptimized: true`) so static images (including foil textures) are served directly from `public/`.

## Architecture and conventions

1. **Tailwind-first utility layer**: All page-level UI is styled with Tailwind utilities; no component-scoped CSS modules or CSS-in-JS is used. Global tokens live in `globals.css` and are exposed to Tailwind through `@theme inline`.
2. **Vendored stylesheet strategy**: The Pokemon card CSS is not modified in place. Instead, it is imported in strict order and then overridden by `foil-overrides.css`, which loads last so equal-specificity selectors win. This keeps the upstream license headers intact while adapting the DOM shape.
3. **Per-rarity theme files**: Each foil type gets its own CSS file under `src/styles/foil/`, making it trivial to add or swap a rarity without touching others. The list of imported files in `layout.tsx` is the single source of truth for which foils are active.
4. **CSS custom properties drive visuals**: Card aspect ratio, radius, glow color, pointer position, rotation, and scale are all driven by CSS variables (`--card-aspect`, `--card-radius`, `--rotate-x`, `--pointer-x`, etc.), updated at runtime by JavaScript (tilt rAF loop). New visual variants are added by overriding these variables rather than writing new class chains.
5. **Dark mode via `prefers-color-scheme`**: A media query in `globals.css` swaps `--background` and `--foreground` for dark mode; no explicit light/dark toggle classes are present.
6. **Mobile form UX**: A `@media (hover: none) and (pointer: coarse)` block bumps input font size to 16px to prevent iOS Safari auto-zoom on focus.
7. **Static asset serving**: Images, sounds, and foil textures live under `public/` and are referenced by absolute paths (e.g. `/foil/img/grain.webp`); Next image optimization is disabled so they bypass the pipeline.

## Conventions and constraints

- **Import order matters**: `base.css` → `cards.css` → per-foil themes → `foil-overrides.css`. Changing this order breaks the intended specificity cascade (documented in comments in `layout.tsx` and `foil-overrides.css`).
- **Foil DOM must stay flat**: The overrides explicitly reset `transform`, `will-change`, and `z-index` on `.foil-root` so the shine's `mix-blend-mode: color-dodge` blends against the sibling parallax canvas rather than being trapped in a stacking context.
- **Full-face clipping for non-Pokemon cards**: Overrides force `--clip*` variables to `inset(0)` so the foil covers the entire card face instead of the Pokemon frame clip paths defined in `cards.css`.
- **Cutout masking uses a dedicated class**: The overrides use `.foil-cutout` (not the upstream `.masked`) to avoid suppressing procedural layers that supply each foil's `--foil` image.
- **No Tailwind config file**: With Tailwind v4 the configuration is CSS-only (`@theme inline`); there is no `tailwind.config.js`/`.ts`.
- **Fonts via next/font**: Only `Geist` and `Geist_Mono` are loaded and exposed as CSS variables bound to Tailwind's `--font-sans` / `--font-mono`.