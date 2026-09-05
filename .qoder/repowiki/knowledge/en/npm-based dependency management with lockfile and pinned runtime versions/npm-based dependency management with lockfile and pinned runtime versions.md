---
kind: dependency_management
name: npm-based dependency management with lockfile and pinned runtime versions
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - .gitignore
    - drizzle.config.ts
---

## System/Approach

This Next.js project uses **npm** as its package manager. Dependencies are declared in `package.json` under both `dependencies` (runtime) and `devDependencies` (build/tooling), and a `package-lock.json` is committed to the repository, pinning exact resolved versions for reproducible installs.

There is no vendoring of npm packages (no `vendor/`, no Yarn PnP, no pnpm store). The only vendored assets are static data under `local-work/` (game asset lists, images, etc.), which are not npm-managed dependencies.

## Key Files

- `package.json` — single source of truth for all third-party packages, scripts, and version ranges.
- `package-lock.json` — committed lockfile that pins every transitive dependency to an exact version; used by npm to ensure deterministic builds.
- `.gitignore` — explicitly ignores `/node_modules` and various package-manager caches (`.pnp`, `.yarn/*`, debug logs), confirming npm is the chosen tool and that the node_modules tree is never checked in.
- `drizzle.config.ts` — Drizzle ORM configuration (not a package manifest), but paired with `drizzle-kit` from `package.json` for schema migrations stored under `drizzle/`.

## Architecture and Conventions

- **Single workspace**: There is one `package.json` at the repo root; no per-package manifests or monorepo setup.
- **Runtime vs dev split**: All production-facing libraries (Next.js, React, Three.js, Firebase, Drizzle ORM, Framer Motion, DnD Kit, Recharts, etc.) live in `dependencies`; build-time tooling (TypeScript, ESLint, Tailwind v4, PostCSS, type definitions) lives in `devDependencies`.
- **Version strategy**: Runtime dependencies use caret (`^`) ranges (e.g. `next: "16.0.10"`, `react: "19.2.0"`, `three: ^0.185.1`), allowing minor/patch updates within the major version. Dev dependencies similarly use `^` ranges (e.g. `typescript: ^5`, `eslint: ^9`). The lockfile then resolves these to exact versions.
- **Scripts as entry points**: `package.json` scripts orchestrate the full lifecycle — `dev` runs DB setup + migration + Next dev server; `build` runs DB setup + migration + Next build; `db:*` commands wrap `drizzle-kit`; data ingestion tasks are exposed via `data:*` scripts using `npx tsx` to run TypeScript directly.
- **No private registry or proxy config**: No `.npmrc`, `npmrc`, or `packageManager` field was found; the project relies on the default public npm registry.
- **Node/TS toolchain**: TypeScript is configured via `tsconfig.json` and executed through `tsx` (invoked via `npx tsx` in scripts); types for external packages are installed as separate `@types/*` dev dependencies where available.

## Conventions and Constraints

- `node_modules` must never be committed (enforced by `.gitignore`).
- Lockfile (`package-lock.json`) is the authoritative source for exact dependency resolution and should be updated alongside `package.json` changes.
- Scripts assume Node/npm availability; there is no explicit `engines` field restricting Node versions in this snapshot.
- Database migrations are managed via Drizzle (`drizzle-kit generate` / `push`) and stored as SQL files under `drizzle/`, versioned incrementally — this is part of the project's broader dependency on the database layer but not an npm dependency concern.
- Local development data and test fixtures under `local-work/` are treated as internal artifacts, not npm dependencies.