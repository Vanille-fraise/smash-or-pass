---
kind: dependency_management
name: npm-based dependency management with lockfile and scripts-driven setup
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - drizzle.config.ts
    - .gitignore
    - scripts/migrate.ts
    - scripts/db-setup.ts
    - scripts/add-hand-subject-lists.ts
    - scripts/build-apr-lists.ts
    - scripts/download-hand-subjects.ts
    - scripts/import-local-lists-to-db.ts
    - scripts/build-music-hand-subjects.ts
---

## System / Approach

This Next.js application manages third-party dependencies exclusively through **npm** (Node Package Manager). There is no `yarn.lock`, `pnpm-lock.yaml`, or vendored `node_modules` committed to the repository — only `package.json` and `package-lock.json` are tracked, so the lockfile is the source of truth for reproducible installs.

The project uses a standard npm workspace layout: runtime dependencies live under `dependencies`, build-time tooling under `devDependencies`. No private registry, `.npmrc`, `NPM_TOKEN`, or proxy configuration was found in the repository; all packages resolve against the default public `https://registry.npmjs.org/` as recorded in `package-lock.json`.

## Key Files

- `package.json` — declares the package name (`smash-or-pass`), version (`0.1.0`), and all runtime + dev dependencies (Next.js 16, React 19, Drizzle ORM, Firebase, Framer Motion, Tailwind CSS v4, Three.js, etc.).
- `package-lock.json` — lockfile (lockfileVersion 3) pinning every transitive dependency to an exact resolved tarball URL and integrity hash from the public npm registry.
- `scripts/*.ts` / `scripts/*.mjs` — npm scripts drive database migrations (`db:setup`, `db:push`, `db:generate`, `db:studio`) and data ingestion tasks via `tsx`; these are invoked by the `dev`, `build`, and `data:*` npm scripts rather than being managed as separate packages.
- `drizzle.config.ts` — Drizzle ORM migration config; migrations themselves are SQL files under `drizzle/` plus JSON snapshots under `drizzle/meta/`, treated as code-managed schema versions rather than npm packages.
- `.gitignore` — ignores `node_modules/`, `*.log`, and also contains Yarn/PNPM artifacts (`.yarn/*`, `yarn-debug.log*`, `.pnpm-debug.log*`), indicating awareness of alternative toolchains but not their use here.

## Architecture & Conventions

- **Single manifest**: All dependencies are declared centrally in `package.json`; there are no per-package subproject manifests.
- **Lockfile enforced**: The presence of `package-lock.json` means CI and local installs should use `npm ci` / `npm install` to honor the pinned tree.
- **Scripts over plugins**: Database and data-pipeline concerns are wired into npm scripts (`db:setup`, `db:migrate`, `data:add-hand-subject-lists`, `data:apr-lists`, `data:hand-subjects`, `data:import-local-lists`, `data:music-hand-subjects`) that call `tsx` on TypeScript scripts under `scripts/`. This keeps tooling as plain scripts instead of introducing extra dependency layers.
- **No vendoring**: Dependencies are never checked into `vendor/` or similar directories; they are installed into `node_modules/` at build time.
- **Python side-by-side**: A small Python image pipeline lives under `scripts/image-pipeline/` with its own `setup.sh`, but it is not managed via npm — it is a separate artifact invoked directly.

## Conventions & Constraints

- **Public registry only**: All `resolved` URLs in `package-lock.json` point to `https://registry.npmjs.org/...`; no private registry or mirror is configured.
- **Semver ranges**: Runtime dependencies use caret ranges (e.g. `^6.3.1`, `^12.23.26`, `^0.45.1`), allowing minor/patch updates within the major version; some core packages like `next`, `react`, `react-dom` are pinned to exact versions (`16.0.10`, `19.2.0`).
- **Dev-only tooling**: Linting (`eslint ^9`, `eslint-config-next 16.0.1`), type definitions (`@types/*`), and build tooling (`tailwindcss ^4`, `@tailwindcss/postcss ^4`, `typescript ^5`) are isolated in `devDependencies`.
- **Database migrations as code**: Schema changes are expressed as numbered SQL files under `drizzle/` (e.g. `0000_round_shaman.sql` … `0006_kind_victor_mancha.sql`) with corresponding snapshots in `drizzle/meta/`, generated via `drizzle-kit generate` and pushed via `drizzle-kit push` — this is the repo's versioned-database convention, not an npm package strategy.
- **Environment variables**: Secrets (database credentials, API keys) are loaded via `dotenv` (`.env.local`) and consumed by scripts; no secrets are committed alongside dependencies.