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
    - scripts/db-setup.ts
    - scripts/migrate.ts
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/pipeline.py
    - scripts/image-pipeline/local_runner.py
    - scripts/image-pipeline/modal/modal_app.py
    - drizzle/_journal.json
---

## Build System Overview

This is a Next.js 16 application (React 19, TypeScript) with no Makefile, Dockerfile, or CI pipeline in the repository. The build and data preparation flow is driven entirely by `package.json` scripts and a set of Node/TypeScript utility scripts under `scripts/`, plus a separate Python image-processing pipeline.

### Application Build
- **Framework**: Next.js 16 (`next: 16.0.10`) with Turbopack enabled via `next.config.ts` (`turbopack.root = PROJECT_ROOT`).
- **Image optimization disabled**: `images.unoptimized = true` because images are served from Cloudflare R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) and Google user content, which are whitelisted via `remotePatterns`.
- **Dev server**: `npm run dev` runs `db:setup`, then `migrate.ts`, then `next dev`.
- **Production build**: `npm run build` runs `scripts/db-setup.ts`, then `scripts/migrate.ts`, then `next build`. The built output is intended for deployment on Vercel (no custom Dockerfile).
- **Runtime**: `npm start` runs `next start`.

### Database Migration & Schema
- **ORM**: Drizzle ORM with PostgreSQL dialect.
- **Schema source**: `src/db/schema.ts`.
- **Migration artifacts**: Versioned SQL migrations live in `drizzle/` (e.g. `0000_round_shaman.sql` … `0008_sweet_white_queen.sql`) with JSON snapshots in `drizzle/meta/` and a `_journal.json` tracking order.
- **Config**: `drizzle.config.ts` reads `DATABASE_URL` from `.env.local` and points at `./src/db/schema.ts` → `./drizzle`.
- **CLI commands**:
  - `npm run db:push` — `drizzle-kit push` (push schema to DB).
  - `npm run db:generate` — `drizzle-kit generate` (generate migration files).
  - `npm run db:studio` — `drizzle-kit studio` (visual DB explorer).
  - `npm run db:setup` — runs `scripts/db-setup.ts` (creates DB/user if needed).
  - `npm run migrate` — runs `scripts/migrate.ts` (applies pending migrations).

### Data Preparation Scripts
The repo contains many one-off Node/TypeScript scripts invoked via `npm run <name>` that populate or transform data before the app runs:
- `data:add-hand-subject-lists` — `scripts/add-hand-subject-lists.ts`
- `data:apr-lists` — `scripts/build-apr-lists.ts`
- `data:backfill-card-images` — `scripts/backfill-card-images.ts`
- `data:backfill-foreground` — `scripts/foreground-backfill.ts`
- `data:hand-subjects` — `scripts/download-hand-subsubjects.ts`
- `data:import-local-lists` — `scripts/import-local-lists-to-db.ts`
- `data:music-hand-subjects` — `scripts/build-music-hand-subjects.ts`
- Additional utilities: `create-anon-user.ts`, `fix-database.ts`, `repair-r2-urls.ts`, `test-db.ts`, `test_review.ts`, `python_serv_r2_test.py`, etc.

These scripts use `dotenv` to load environment variables and interact with Firebase Admin, Neon Serverless Postgres, and Cloudflare R2.

### Image Processing Pipeline (Python)
A separate Python-based image pipeline lives under `scripts/image-pipeline/`:
- **Environment manager**: `uv` (Astral's Python toolchain). `setup.sh` creates a venv at `scripts/image-pipeline/.venv` using Python 3.12 and installs `torch`, `transformers`, `pillow`, `numpy`, `einops`, `kornia`, `timm`, `omegaconf`, `pyyaml`, `imageio`, `trimesh`, `e3nn`, `addict`, `plyfile`, `matplotlib`.
- **Depth Anything 3**: Not installed via pip (xformers fails to build on macOS); instead it is cloned lazily into `scripts/image-pipeline/.cache/depth-anything-3` on first run and shimmed per a known upstream issue.
- **Entry points**: `local_runner.py` and `pipeline.py`; a Modal cloud runner exists as `modal/modal_app.py`.
- **Invocation**: After setup, run via `uv run python scripts/image-pipeline/pipeline.py <list-slug> [<list-slug> ...]`.

### Linting & Types
- **Linting**: ESLint 9 via `eslint.config.mjs` and `eslint-config-next`.
- **Types**: TypeScript 5 with `@types/node`, `@types/react`, `@types/three`, etc., configured by `tsconfig.json`.
- **CSS**: Tailwind CSS v4 with `@tailwindcss/postcss`.

### Deployment & CI
- No CI configuration (no `.github/`, no `build.yml`, no `ci.yml`) is present in the repository.
- No containerization (no `Dockerfile`, no `docker-compose.*`).
- The project appears targeted at Vercel deployment given the Next.js setup; the `next.config.ts` and `package.json` scripts follow standard Vercel conventions.

### Conventions Observed
- All long-running or non-Node tasks (database setup, migrations, data imports) are wrapped as npm scripts so they can be chained into `dev` and `build`.
- Database schema changes go through Drizzle migrations: modify `src/db/schema.ts`, run `db:generate`, commit the generated SQL under `drizzle/`, then deploy.
- Environment-sensitive configuration is loaded from `.env.local` (Drizzle) and presumably runtime env vars (Next.js, Firebase, R2, Neon) — there is no centralized config file beyond these.
- The Python image pipeline is isolated from the Node build: it requires its own `uv` venv and must be set up separately via `scripts/image-pipeline/setup.sh`.