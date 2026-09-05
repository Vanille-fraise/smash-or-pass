---
kind: build_system
name: Next.js + Drizzle Build & Migration Pipeline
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
---

## Build System Overview

This project is a Next.js 16 application built and deployed via npm scripts. There is no Makefile, Dockerfile, or CI pipeline in the repository — the build system is entirely script-driven through `package.json` scripts and TypeScript/Python helper scripts under `scripts/`.

### Core Build Commands

- **Development**: `npm run dev` runs database setup (`scripts/db-setup.ts`), applies migrations (`scripts/migrate.ts`), then starts `next dev`. It uses Turbopack for fast incremental builds (configured in `next.config.ts`).
- **Production build**: `npm run build` runs the same DB setup and migration steps before invoking `next build`, ensuring the production bundle always has an up-to-date schema.
- **Start**: `npm start` runs `next start` to serve the built output.
- **Linting**: `npm run lint` invokes ESLint (configured via `eslint.config.mjs`).

### Database Build Integration

The build pipeline integrates Drizzle ORM as a first-class build step:

- `drizzle.config.ts` defines the PostgreSQL dialect, points schema to `./src/db/schema.ts`, outputs migrations to `./drizzle/`, and reads `DATABASE_URL` from `.env.local`.
- `npm run db:push` / `db:generate` / `db:studio` are exposed via drizzle-kit.
- `scripts/db-setup.ts` is idempotent: it connects to Neon serverless Postgres and runs `migrate(db, { migrationsFolder: './drizzle' })`, gracefully handling "already exists" errors so it can be safely re-run on every deploy.
- `scripts/migrate.ts` performs legacy data migration from local JSON files (under `data/users`, `data/lists`, `data/cards`, `data/list-reviews`) into the database using upsert semantics (`onConflictDoUpdate` / `onConflictDoNothing`).

### Image Processing Pipeline

A separate Python-based image processing pipeline lives under `scripts/image-pipeline/`:

- `setup.sh` creates a uv-managed virtual environment at `scripts/.venv` using Python 3.12, installs PyTorch/TensorFlow ecosystem packages (torch, torchvision, transformers, pillow, numpy, etc.), and lazily clones Depth Anything 3 source into `.cache/depth-anything-3` on first run to avoid macOS build issues with xformers.
- The pipeline is invoked via `uv venv --python 3.12` and `pipeline.py <list-slug> ...`.

### Configuration & Constraints

- **Next.js config** (`next.config.ts`): Turbopack enabled with root set to `process.cwd()`; images are unoptimized and allow remote patterns from Cloudflare R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) and Google user content (`lh3.googleusercontent.com`).
- **Environment**: All scripts load `.env.local` via `dotenv/config`; `DATABASE_URL` is required by both `db-setup.ts` and `drizzle.config.ts`.
- **No containerization or CI**: There are no Dockerfiles, docker-compose files, GitHub Actions workflows, or Vercel configuration files in the repo. Deployment appears to target Vercel (given Next.js + `@vercel/analytics` dependency) but the platform-specific config is not committed.
- **Versioning**: Package version is `0.1.0` in `package.json`; no semantic versioning automation is present.

### Script Inventory

Additional utility scripts under `scripts/` support data operations rather than building the app:
- `add-hand-subject-lists.ts`, `build-apr-lists.ts`, `build-music-hand-subjects.ts`, `download-hand-subjects.ts`, `import-local-lists-to-db.ts` — data ingestion and list building.
- `create-anon-user.ts`, `fix-database.ts`, `repair-r2-urls.ts`, `test-db.ts`, `test_review.ts` — maintenance utilities.
- `hand-subject-sources.ts` — shared data sources.
- `python_serv_r2_test.py` — Python-side R2 connectivity test.