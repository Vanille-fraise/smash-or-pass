---
kind: build_system
name: Next.js + Drizzle Migration Build & Data Pipeline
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
    - drizzle/0000_round_shaman.sql
    - drizzle/meta/_journal.json
---

## Build System Overview

This repository is a Next.js 16 application built and deployed primarily through npm scripts, with Drizzle ORM handling database migrations and a Python-based image-processing pipeline for asset preparation.

### Core Build Commands (`package.json`)
- `npm run dev` — runs `scripts/db-setup.ts`, then `scripts/migrate.ts`, then `next dev`. This bootstraps the DB schema and migrates legacy JSON data before starting the dev server.
- `npm run build` — runs `scripts/db-setup.ts`, then `scripts/migrate.ts`, then `next build`. The same pre-build steps ensure the database is ready before the production bundle is generated.
- `npm run start` — runs `next start` to serve the compiled output.
- `npm run lint` — runs ESLint via `eslint.config.mjs` (ESLint 9 flat config).

### Database Migrations (Drizzle)
- Schema source: `src/db/schema.ts`.
- Migration files live in `drizzle/` as numbered SQL files (`0000_round_shaman.sql` … `0008_sweet_white_queen.sql`) plus snapshots under `drizzle/meta/` and a `_journal.json` tracking state.
- `drizzle.config.ts` reads `.env.local` for `DATABASE_URL`, points at the PostgreSQL dialect, and outputs migrations to `./drizzle`.
- `db:push` (`drizzle-kit push`) pushes schema changes to the connected DB; `db:generate` regenerates migration SQL from schema diffs; `db:studio` opens the Drizzle Studio UI.
- `scripts/db-setup.ts` is idempotent: it calls `drizzle-orm/neon-http/migrator` against `./drizzle` and treats "already exists" errors as success, making it safe to run on every deploy.
- `scripts/migrate.ts` is a one-time data migration that reads legacy JSON files from a local `data/` directory (`users/*.json`, `lists/*.json`, `cards/*.json`, `list-reviews/*.json`) and upserts them into the Postgres tables using Drizzle ORM. It also creates a default user if missing.

### Next.js Configuration
- `next.config.ts` enables Turbopack (`turbopack.root = PROJECT_ROOT`) and disables Next.js image optimization (`images.unoptimized: true`) because images are served from Cloudflare R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) and Googleusercontent, which are whitelisted via `remotePatterns`.

### Data & Asset Pipelines
- `scripts/image-pipeline/setup.sh` sets up an isolated Python 3.12 virtual environment managed by `uv` (not pip). It installs PyTorch, torchvision, transformers, Pillow, NumPy, and other ML dependencies required by the Depth Anything 3 monocular depth estimation pipeline used to generate parallax effects for game assets.
- The pipeline itself lives under `scripts/image-pipeline/` (`pipeline.py`, `local_runner.py`, `modal/modal_app.py`) and is invoked via the venv created by setup.sh. It lazily clones the official Depth Anything 3 repo into `scripts/image-pipeline/.cache/depth-anything-3` on first run.
- Additional data scripts under `scripts/` handle importing lists, downloading hand subjects, backfilling card images, building APR lists, etc., each exposed as `npm run data:*` commands.

### Versioning & Deployment
- Application version is declared in `package.json` (`"version": "0.1.0"`). No CI/CD configuration (GitHub Actions, Dockerfile, Makefile) was found in the repository root; deployment appears to be handled externally (likely Vercel given the Next.js + Neon + R2 stack), with the `build` script ensuring DB migrations run before bundling.

### Conventions Observed
- All scripts load `.env.local` via `dotenv/config` before connecting to external services.
- Database operations are guarded by try/catch blocks that treat "already exists" as non-fatal, enabling repeated runs during development and deployments.
- Legacy data migration uses upsert semantics (`onConflictDoUpdate` / `onConflictDoNothing`) so re-running migrations is safe.
- The Python image pipeline is intentionally isolated from the Node toolchain via `uv` venv rather than sharing a global Python environment.