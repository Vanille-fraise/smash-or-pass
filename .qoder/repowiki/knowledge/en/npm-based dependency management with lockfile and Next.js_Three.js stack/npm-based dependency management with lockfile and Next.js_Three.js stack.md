---
kind: dependency_management
name: npm-based dependency management with lockfile and Next.js/Three.js stack
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - src/components/parallax/ParallaxCanvas.tsx
    - src/components/parallax/parallaxCore.ts
    - drizzle.config.ts
---

## System / Approach

This repository uses **npm** as the package manager for a Node/Next.js application. Dependencies are declared in `package.json` (both `dependencies` and `devDependencies`) and pinned to exact installed versions by a committed `package-lock.json` (lockfileVersion 3). There is no vendored `node_modules` directory — packages are resolved from the public npm registry at install time.

The project does not use a private registry, `.npmrc`, `pnpm`, or Yarn workspaces. The only traces of alternative managers in `.gitignore` (`yarn/*`, `.pnpm-debug.log*`) indicate awareness of them but no active usage. Scripts in `package.json` invoke tools via `npx tsx ...` and `drizzle-kit`, keeping tooling as npm-managed dev dependencies rather than globally installed binaries.

## Key Files

- `package.json` — single source of truth for runtime and dev dependencies; defines all npm scripts (`dev`, `build`, `start`, `lint`, data-import scripts, `db:*` commands).
- `package-lock.json` — deterministic lockfile that pins every transitive dependency version and integrity hash; checked into version control so installs are reproducible across environments.
- `src/components/parallax/ParallaxCanvas.tsx` and `src/components/parallax/parallaxCore.ts` — the only places `three` is imported, anchoring the Three.js dependency to the render core.
- `scripts/*.ts` / `scripts/*.mjs` — CLI/data scripts that depend on `dotenv`, `drizzle-orm`, `@google/genai`, `cheerio`, etc., all pulled from `package.json`.
- `drizzle.config.ts` — Drizzle ORM configuration consumed by `drizzle-kit` scripts defined in `package.json`.

## Architecture & Conventions

- **Single-package monorepo**: one `package.json` at the repo root governs all code under `src/`, `scripts/`, and tooling. There are no sub-package manifests.
- **Version ranges**: most dependencies use caret ranges (`^x.y.z`) allowing minor/patch updates within the major version, except for tightly coupled packages like `next` (`16.0.10`), `react` (`19.2.0`), `react-dom` (`19.2.0`), and `eslint-config-next` (`16.0.1`) which are pinned to exact versions to keep the Next.js + React + ESLint config in sync.
- **Type definitions co-located**: each runtime dependency that ships JavaScript without types has a matching `@types/*` package in `devDependencies` (e.g., `@types/three`, `@types/nodemailer`, `@types/colorthief`, `@types/uuid`).
- **Tooling via scripts**: database migrations, seeding, and data imports are invoked through npm scripts (`npm run db:push`, `npm run db:generate`, `npm run data:add-hand-subject-lists`, etc.) rather than ad-hoc command-line invocations, ensuring the same dependency resolution is used in CI and locally.
- **No bundler-level overrides**: there is no custom webpack/Vite config altering how `three` is bundled beyond what Next.js provides; Three.js is treated as a standard npm dependency.

## Conventions & Constraints

- All third-party packages must be declared in `package.json`; there is no inline `require()` of unmanaged modules.
- The lockfile (`package-lock.json`) is authoritative — any change to `package.json` should be followed by committing the updated lockfile to keep builds deterministic.
- Development-only tooling (TypeScript, ESLint, Tailwind, Drizzle kit) lives exclusively in `devDependencies` and is never shipped to production.
- Runtime dependencies are kept minimal and scoped to the app's needs: UI (`framer-motion`, `recharts`, `@dnd-kit/*`), rendering (`three`), backend utilities (`firebase`, `firebase-admin`, `@neondatabase/serverless`, `nodemailer`, `aws4fetch`, `cheerio`, `colorthiff`, `uuid`, `negotiator`, `@formatjs/intl-localematcher`, `@vercel/analytics`, `dotenv`).
- No private npm registry or proxy is configured; all packages resolve from `https://registry.npmjs.org` as recorded in the lockfile.