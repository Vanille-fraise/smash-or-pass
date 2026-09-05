---
kind: frontend_style
name: Tailwind CSS v4 + CSS Modules Styling System with Design Tokens
category: frontend_style
scope:
    - '**'
source_files:
    - src/app/globals.css
    - src/app/layout.tsx
    - postcss.config.mjs
    - src/components/SwipeCard.module.css
    - src/components/TopNav.module.css
    - src/components/ImageUpload.module.css
    - src/components/Deck.module.css
    - src/components/EmojiOverlay.module.css
    - package.json
---

## What system/approach is used

The project uses **Tailwind CSS v4** (via `@tailwindcss/postcss` and `tailwindcss@^4`) as the primary styling framework, combined with **CSS Modules** for component-scoped styles. The global stylesheet lives at `src/app/globals.css`, imported once in the root layout (`src/app/layout.tsx`). Fonts are provided by Next.js built-in Google Fonts loader (`Geist` sans and `Geist_Mono` mono) and exposed as CSS custom properties.

There is no separate `tailwind.config.*` file — Tailwind v4's new configuration model relies on CSS-based theming via `@theme inline` blocks inside `globals.css`. This means design tokens, colors, fonts, and breakpoints are declared directly in CSS rather than a JS config object.

## Key files and packages

- `src/app/globals.css` — single source of truth for global theme tokens, dark mode, base resets, and keyframe animations
- `src/app/layout.tsx` — imports `globals.css`, injects font variables into `<body>`
- `postcss.config.mjs` — registers `@tailwindcss/postcss` plugin (no other PostCSS plugins)
- `package.json` — declares `tailwindcss@^4` and `@tailwindcss/postcss@^4` as dev dependencies; no UI component library dependency
- Per-component `.module.css` files under `src/components/` (e.g. `SwipeCard.module.css`, `TopNav.module.css`, `ImageUpload.module.css`, `Deck.module.css`, `EmojiOverlay.module.css`) — each scoped to its component

## Architecture and conventions

### Global design tokens
All visual tokens live in `:root` CSS custom properties and are mapped into Tailwind's theme via `@theme inline`:

```css
:root {
  --background: #ffffff;
  --foreground: #171717;
  --card-width: min(90vw, 24rem);
  --mobile-form-control-font-size: 16px;
  --mobile-form-control-line-height: 1.5;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --font-sans: var(----font-geist-sans);
  --font-mono: var(--font-geist-mono);
}
```

This pattern lets components use semantic class names like `text-foreground` / `bg-background` instead of hard-coded hex values, while still allowing runtime overrides through CSS variables.

### Dark mode
Dark mode is handled purely via a `@media (prefers-color-scheme: dark)` block that redefines `--background` and `--foreground`. No explicit `dark:` class toggling is configured — it follows the OS preference automatically.

### Component styling strategy
Each interactive or visually distinct component ships a co-located `.module.css` file alongside its `.tsx` file. These modules import shared utilities via `@reference "../app/globals.css"` so they can reuse Tailwind utility classes without duplicating them. Components then apply styles using Tailwind's `@apply` directive inside the module rules, e.g.:

```css
.card {
  @apply relative w-full max-w-sm aspect-[3/4] rounded-xl select-none touch-none bg-white dark:bg-zinc-900 cursor-grab active:cursor-grabbing;
  transition: transform 220ms ease, opacity 220ms ease;
}
```

This hybrid approach keeps per-component layout/animation logic local while leveraging Tailwind's utility layer for spacing, colors, and responsive variants.

### Typography
Typography is centralized: `Geist` (sans) and `Geist_Mono` (mono) are loaded via `next/font/google`, their CSS variable names (`--font-geist-sans`, `--font-geist-mono`) are registered in `@theme inline`, and the root `<body>` receives both variables plus `antialiased`. Components reference these via `font-sans` / `font-mono` utilities.

### Animations
Custom keyframes are defined globally in `globals.css` (e.g. `mesh-drift` for a dynamic background gradient) and reused across components. Component-specific animations (e.g. stamp effects, particle float-up) live inside the relevant `.module.css` files.

### Responsive strategy
Responsive behavior is expressed through Tailwind's breakpoint utilities (`sm:px-6`, etc.) and media queries in CSS. A specific mobile form UX rule prevents iOS Safari auto-zoom on focused inputs via a `@media (hover: none) and (pointer: coarse)` block.

## Conventions and constraints

- **No utility-first-only approach**: Components mix Tailwind utilities (via `@apply`) with hand-written CSS for complex interactions (drag states, stamp overlays, parallax). Pure utility-only classes are not used directly in JSX props.
- **Scoped styles required for complex components**: Any component needing more than simple utility composition gets a `.module.css` sibling file — observed consistently for `SwipeCard`, `TopNav`, `ImageUpload`, `Deck`, `EmojiOverlay`.
- **Global token discipline**: All brand colors, fonts, and spacing tokens must go through CSS variables in `:root` and be surfaced via `@theme inline`; hard-coded color literals appear only in animation keyframes or stamp borders where direct hex values are intentional.
- **Dark mode is automatic**: There is no manual dark-mode toggle; themes switch based on `prefers-color-scheme`. Components should use `dark:` variants when needed.
- **Fonts are injected via CSS variables**: New fonts cannot be added by editing `tailwind.config` (which doesn't exist); they must be loaded via `next/font` and registered in `@theme inline`.
- **PostCSS pipeline is minimal**: Only `@tailwindcss/postcss` is registered; no Sass, Less, or other preprocessors are involved.