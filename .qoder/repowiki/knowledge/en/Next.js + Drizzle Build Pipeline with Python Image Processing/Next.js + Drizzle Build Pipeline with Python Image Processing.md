---
kind: build_system
name: Next.js + Drizzle Build Pipeline with Python Image Processing
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - scripts/image-pipeline/pipeline.py
    - scripts/db-setup.ts
    - scripts/migrate.ts
    - scripts/build-apr-lists.ts
    - scripts/download-hand-subjects.ts
    - scripts/backfill-card-images.ts
---

## Build System Overview

This project is a Next.js 16 application built entirely through npm scripts in `package.json`. There are no Makefiles, Dockerfiles, or CI pipeline definitions checked into the repository — the build system is script-driven and designed for local development and Vercel-style deployments.

## Core Build & Dev Scripts

- **`npm run dev`** — bootstraps the database via `scripts/db-setup.ts`, runs migrations with `scripts/migrate.ts`, then starts the Next.js dev server. This is the single entry point for local development.
- **`npm run build`** — runs `scripts/db-setup.ts` and `scripts/migrate.ts` before invoking `next build`, ensuring the production bundle is generated against an up-to-date schema.
- **`npm run start`** — launches the built Next.js app via `next start`.
- **Linting**: `npm run lint` runs ESLint (configured via `eslint.config.mjs`).

## Database Migration Build Step

Database state is managed by Drizzle ORM (`drizzle-kit`). The migration flow is:
- `drizzle.config.ts` points to `./src/db/schema.ts` as the source of truth and outputs SQL migrations into `./drizzle/` (one numbered `.sql` file per migration, e.g. `0000_round_shaman.sql`, `0008_sweet_white_queen.sql`).
- `npm run db:generate` produces new migration files from schema changes.
- `npm run db:push` pushes schema changes directly to the database.
- `npm run db:studio` opens the Drizzle Studio UI.
- `scripts/db-setup.ts` and `scripts/migrate.ts` are invoked automatically by `dev` and `build` to ensure the DB is ready before the app starts.

## Next.js Configuration

`next.config.ts` configures:
- Turbopack enabled with `root: PROJECT_ROOT` for faster builds.
- Image optimization disabled (`images.unoptimized: true`) because images are served from Cloudflare R2 and Google user content via `remotePatterns` — this avoids Next.js image reprocessing at build time.

## Data & Asset Preprocessing Pipelines

The repo contains substantial offline data-processing tooling under `scripts/` that feeds assets into the app but is not part of the standard `npm run build`:

- **Python image pipeline** (`scripts/image-pipeline/pipeline.py`): A standalone PyTorch-based parallax image processor that reads source artwork from `local-work/apr-lists/<list>/`, classifies each image (transparent / solid black bg / solid white bg / opaque), optionally runs background removal via the `egeorcun/lucida` BiRefNet model, generates depth maps via `depth-anything/DA3-SMALL`, and writes transparent foreground PNGs plus depth maps to `local-work/parallax/<list>/`. It also emits `report.json` per list and a global `manifest.json` index. The Depth-Anything-3 sources are cloned on first run into `scripts/image-pipeline/.cache/depth-anything-3` to avoid xformers build failures on macOS; heavy optional deps (`moviepy`, `open3d`, etc.) are shimmed out.
- **TypeScript data scripts** under `scripts/` handle tasks like building APR lists (`build-apr-lists.ts`, `build-lol-apr-lists.mjs`), downloading hand subjects (`download-hand-subjects.ts`), backfilling card images (`backfill-card-images.ts`, `foreground-backfill.ts`), importing local lists into the DB (`import-local-lists-to-db.ts`), and managing music hand subjects (`build-music-hand-subjects.ts`). These are invoked via dedicated npm scripts such as `data:add-hand-subject-lists`, `data:apr-lists`, `data:hand-subjects`, `data:music-hand-subjects`, `data:backfill-card-images`, `data:backfill-foreground`, `data:import-local-lists`.

## Versioning & Deployment

- Version is declared once in `package.json` (`"version": "0.1.0"`) and the project is marked `"private": true`, indicating it is not published to npm.
- No Dockerfile, containerization, or CI configuration (GitHub Actions, GitLab CI, CircleCI, Jenkins) exists in the repository. The absence of any CI/build artifacts suggests deployment is handled externally (e.g., Vercel, inferred from the `@vercel/analytics` dependency).
- Environment variables are loaded via `dotenv` (see `drizzle.config.ts` loading `.env.local`; other scripts use `dotenv` for secrets like `DATABASE_URL`).

## Conventions Observed

- All build-time side effects (DB setup, migrations) are explicitly chained inside `dev` and `build` scripts rather than relying on Next.js hooks.
- Database migrations are versioned numerically in `drizzle/` and treated as immutable artifacts derived from `src/db/schema.ts`.
- Offline asset generation is decoupled from the Node build: the Python pipeline is run independently and its outputs live under `local-work/parallax/`, separate from the Next.js build output.
- External image sources are whitelisted in `next.config.ts` via `remotePatterns` for Cloudflare R2 and Google user content, matching the storage backends used by the app.