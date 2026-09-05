---
kind: build_system
name: Next.js + Drizzle Build & Deployment Pipeline
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - scripts/migrate.ts
    - scripts/db-setup.ts
    - drizzle/0000_round_shaman.sql
    - drizzle/meta/_journal.json
    - README.md
    - AGENTS.md
    - .gitignore
---

## Build System Overview

This project is a Next.js 16 application built and deployed via npm scripts, with database migrations managed by Drizzle Kit. There are no Makefiles, Dockerfiles, or CI/CD pipeline files in the repository — the build system is entirely script-driven.

## Core Build Scripts (`package.json`)

- **`npm run dev`** — Runs `scripts/db-setup.ts`, then `scripts/migrate.ts`, then `next dev`. This bootstraps the local development environment, applying any pending database migrations before starting the dev server.
- **`npm run build`** — Runs `scripts/db-setup.ts`, then `scripts/migrate.ts`, then `next build`. The production build applies migrations as part of the build step (not at runtime), ensuring the compiled output assumes a migrated database.
- **`npm run start`** — Runs `next start` to serve the production build.
- **`npm run lint`** — Runs ESLint (configured via `eslint.config.mjs`).
- **Database scripts**: `db:push` (`drizzle-kit push`), `db:generate` (`drizzle-kit generate`), `db:setup` (`scripts/db-setup.ts`), `db:studio` (`drizzle-kit studio`).
- **Data ingestion scripts**: `data:add-hand-subject-lists`, `data:apr-lists`, `data:hand-subjects`, `data:import-local-lists`, `data:music-hand-subjects` — all invoked via `npx tsx scripts/*.ts`.

## Database Migration System

- Schema lives in `src/db/schema.ts`.
- Migrations are stored under `drizzle/` as numbered SQL files (`0000_round_shaman.sql` through `0006_kind_victor_mancha.sql`) plus metadata snapshots in `drizzle/meta/`.
- `drizzle.config.ts` reads `DATABASE_URL` from `.env.local` and targets a PostgreSQL dialect.
- The `AGENTS.md` workflow requires that after any DB change, both `npm run dev` and production deployment work from committed migrations only — enforcing that migrations are self-contained and forward-compatible.

## Next.js Configuration

`next.config.ts` configures:
- Turbopack with root set to `process.cwd()`.
- Image optimization disabled (`images.unoptimized: true`) because images are served from Cloudflare R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) and Google user content (`lh3.googleusercontent.com`), which are whitelisted via `remotePatterns`.

## Deployment Target

- The README documents Vercel as the deployment platform; `.vercel` is listed in `.gitignore`.
- Environment variables such as `BLOB_READ_WRITE_TOKEN` must be configured as **Sensitive** in Vercel for blob storage operations.
- No `Dockerfile`, `docker-compose.yml`, GitHub Actions workflows, or other CI/CD configuration files exist in the repository — deployment is expected to be handled by Vercel's native Next.js integration using the `package.json` scripts.

## Data/Image Pipelines

- `scripts/image-pipeline/pipeline.py` and `scripts/image-pipeline/setup.sh` handle image processing outside the main build flow.
- Additional data preparation scripts live directly under `scripts/` (e.g., `build-apr-lists.ts`, `download-hand-subjects.ts`, `migrate.ts`, `test-db.ts`, `repair-r2-urls.ts`).

## Conventions

- Development and production builds both apply database migrations before starting/building — migrations are treated as a prerequisite, not optional runtime behavior.
- All Node-side scripts are executed via `npx tsx`, so TypeScript can be used directly without a separate compilation step.
- Dependencies are pinned via `package-lock.json`; there is no monorepo structure or workspace configuration.
- Linting uses ESLint 9 with the Next.js flat config (`eslint.config.mjs`, `eslint-config-next`).
- Tailwind CSS v4 is configured via PostCSS (`postcss.config.mjs`, `@tailwindcss/postcss`).