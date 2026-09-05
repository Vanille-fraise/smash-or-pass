---
kind: build_system
name: Next.js + Drizzle Kit Build & Data Pipeline
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - scripts/db-setup.ts
    - scripts/migrate.ts
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/pipeline.py
---

## Build System Overview

This is a Next.js 16 application (React 19) with no custom build toolchain beyond the framework defaults. The build and deployment pipeline is npm-script-driven, centered on `package.json` scripts that orchestrate database migrations, data loading, and the standard Next.js build/start cycle.

### Core Build Scripts (`package.json`)

- **`dev`** — runs `db:setup`, then `scripts/migrate.ts` via `tsx`, then `next dev`. This bootstraps the local development environment by setting up DB state and applying schema migrations before starting the dev server.
- **`build`** — runs `scripts/db-setup.ts` and `scripts/migrate.ts` via `tsx`, then `next build`. Production builds always execute DB setup and migration scripts first.
- **`start`** — runs `next start` to serve the production build.
- **Linting** — `eslint` via `npm run lint`, configured through `eslint.config.mjs` and `eslint-config-next`.

### Database Migration & Schema Tooling

The project uses **Drizzle ORM** with **drizzle-kit** for schema management:

- `drizzle.config.ts` declares PostgreSQL dialect, points schema at `./src/db/schema.ts`, and outputs migrations to `./drizzle/`.
- `db:push` — pushes schema changes to the live database (`drizzle-kit push`).
- `db:generate` — generates SQL migration files into `./drizzle/` from the TypeScript schema.
- `db:studio` — opens Drizzle Studio for interactive DB inspection.
- Migrations are stored as numbered SQL files under `./drizzle/` (e.g., `0000_round_shaman.sql` through `0005_smart_tigra.sql`) plus JSON snapshots in `./drizzle/meta/`.
- `scripts/db-setup.ts` and `scripts/migrate.ts` are invoked by both `dev` and `build` to ensure DB state is current.

### Image Processing Pipeline

A separate Python-based image processing pipeline lives under `scripts/image-pipeline/`:

- `setup.sh` creates a `uv`-managed virtual environment using Python 3.12 and installs PyTorch, torchvision, transformers, PIL, numpy, and other ML dependencies needed for monocular depth estimation (Depth Anything 3).
- The pipeline is intentionally not pip-installed; it clones the official Depth Anything 3 repo lazily into `scripts/image-pipeline/.cache/depth-anything-3` on first run and shims missing `xformers` support on macOS.
- Requires `uv` (installed via Homebrew) and Python 3.12.

### Next.js Configuration

`next.config.ts` configures:
- **Turbopack** enabled with root set to `process.cwd()`.
- **Image optimization disabled** (`images.unoptimized: true`) — images are served raw.
- **Remote image patterns** allow fetching from Cloudflare R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) and Google user content (`lh3.googleusercontent.com`).

### Deployment Target

The presence of `.vercel/` indicates Vercel as the deployment target. There is no Dockerfile, Makefile, or CI configuration in this repository — deployment is expected to be handled by Vercel's native Next.js integration, which will invoke `npm run build` (which itself triggers DB setup and migrations). Environment variables like `DATABASE_URL` are consumed via `dotenv` loaded by drizzle-kit and scripts.

### Conventions Observed

- All long-running or one-off tasks (DB setup, migrations, data import, list building) are implemented as standalone TypeScript scripts under `scripts/` and executed via `npx tsx` rather than compiled separately.
- Data-loading scripts follow a `data:*` namespace convention in `package.json` scripts (e.g., `data:add-hand-subject-lists`, `data:apr-lists`, `data:hand-subjects`, `data:import-local-lists`, `data:music-hand-subjects`).
- Database schema evolution is code-first: changes are made to `src/db/schema.ts`, then `drizzle-kit generate` produces versioned SQL migrations under `drizzle/`.
- Development and production builds share the same pre-build step sequence (DB setup → migrate → Next.js build), ensuring parity between environments.