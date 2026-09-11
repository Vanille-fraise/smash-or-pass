---
kind: build_system
name: Next.js + Drizzle Build & Data Pipeline
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - scripts/migrate.ts
    - scripts/db-setup.ts
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/pipeline.py
    - scripts/build-apr-lists.ts
    - scripts/download-hand-subjects.ts
    - scripts/backfill-card-images.ts
---

## Build System Overview

This repository is a Next.js 16 application with no dedicated Makefile, Dockerfile, or CI pipeline in the repository. The build and deployment flow is driven entirely by npm scripts and the Next.js/Vercel ecosystem.

### Core Build Toolchain
- **Framework**: Next.js 16.0.10 (React 19) with TypeScript 5.
- **Build command**: `next build` — invoked via `npm run build`, which first runs database setup and migration before building.
- **Dev server**: `next dev` with Turbopack enabled (`turbopack.root` set to project root in `next.config.ts`).
- **Starter script**: `npm run dev` chains `db:setup` → `scripts/migrate.ts` → `next dev`.
- **Production start**: `next start` (after `build`).
- **Linting**: ESLint 9 via `eslint-config-next` (`npm run lint`).
- **CSS**: Tailwind CSS v4 with PostCSS (`postcss.config.mjs`).
- **Image handling**: `images.unoptimized = true` in `next.config.ts`; remote image sources are whitelisted for Cloudflare R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) and Google user content (`lh3.googleusercontent.com`).

### Database Migration & Schema
- **ORM**: Drizzle ORM with PostgreSQL dialect.
- **Schema source**: `src/db/schema.ts`.
- **Migration output**: SQL files live under `drizzle/` (e.g. `0000_round_shaman.sql` … `0008_sweet_white_queen.sql`), managed by Drizzle Kit.
- **Config**: `drizzle.config.ts` reads `DATABASE_URL` from `.env.local` and points schema/output/dialect accordingly.
- **Scripts**:
  - `npm run db:generate` — generate SQL migrations from schema changes.
  - `npm run db:push` — push schema directly to the database.
  - `npm run db:studio` — open Drizzle Studio UI.
  - `npm run db:setup` — runs `scripts/db-setup.ts` (creates DB/user if needed).
  - `scripts/migrate.ts` — applied automatically during `dev` and `build`.

### Data Ingestion & Image Processing Pipelines
The repo contains several Node/TypeScript scripts under `scripts/` that act as one-off data builders, plus a Python-based image processing pipeline:

- **Node/TS scripts** (invoked via `npx tsx`):
  - `scripts/build-apr-lists.ts`, `scripts/build-music-hand-subjects.ts`, `scripts/add-hand-subject-lists.ts`, `scripts/download-hand-subjects.ts`, `scripts/backfill-card-images.ts`, `scripts/foreground-backfill.ts`, `scripts/import-local-lists-to-db.ts`, `scripts/repair-r2-urls.ts`, `scripts/create-anon-user.ts`, `scripts/test-db.ts`, `scripts/test_review.ts`, etc.
  - These are exposed through npm scripts prefixed `data:*` (e.g. `npm run data:apr-lists`).
- **Python image pipeline** (`scripts/image-pipeline/`):
  - Uses `uv` (Astral's Python package manager) to create an isolated venv at `scripts/image-pipeline/.venv` with Python 3.12.
  - Installs PyTorch, torchvision, transformers, Pillow, NumPy, and other ML dependencies; Depth Anything 3 is cloned lazily into `.cache/depth-anything-3` on first run because its `xformers` dependency cannot build on macOS.
  - Entry point: `scripts/image-pipeline/pipeline.py <list-slug> [...]`; setup via `bash scripts/image-pipeline/setup.sh`.
  - Includes a Modal cloud runner (`modal_app.py`) and a local runner (`local_runner.py`).

### Deployment Assumptions
- No `Dockerfile`, `docker-compose.yml`, or container configuration exists in the repo.
- No CI/CD configuration (`.github/`, `.gitlab-ci.yml`, etc.) is present.
- The project name (`smash-or-pass`) and Next.js framework strongly imply Vercel-style deployment, where `next build` / `next start` are the standard commands.
- Environment variables (notably `DATABASE_URL`) are expected via `.env.local` during development and platform secrets at deploy time.

### Versioning
- Application version is declared in `package.json` as `0.1.0` and marked `private: true` (not published to npm).
- Database schema versions are tracked numerically in `drizzle/meta/` snapshots (0000–0008) alongside the generated SQL migration files.

### Conventions Observed
- All non-trivial build steps are expressed as npm scripts rather than shell scripts or Make targets.
- Database migrations are auto-applied at both dev startup and production build time via `scripts/migrate.ts`.
- External data assets (card images, hand subjects, lists) are ingested through dedicated `scripts/*` tools rather than being committed as static assets.
- The Python image-processing pipeline is intentionally isolated in its own venv and requires manual setup via `setup.sh` before use.