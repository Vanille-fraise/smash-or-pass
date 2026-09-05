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
    - scripts/image-pipeline/setup.sh
    - scripts/migrate.ts
    - scripts/db-setup.ts
    - drizzle/0000_round_shaman.sql
    - drizzle/meta/_journal.json
    - AGENTS.md
---

## What system/approach is used

This project is a **Next.js 16 (App Router)** application built with TypeScript, Tailwind CSS v4, and ESLint. The build pipeline is driven entirely by `npm` scripts in `package.json` and uses:

- **Next.js** as the framework/build tool (`next dev`, `next build`, `next start`).
- **Turbopack** enabled via `next.config.ts` (`turbopack.root = PROJECT_ROOT`) for faster development builds.
- **Drizzle ORM** (`drizzle-kit`) for schema migrations; migrations live under `drizzle/` as numbered SQL files generated from `src/db/schema.ts`.
- A **Python image-processing pipeline** under `scripts/image-pipeline/` that uses `uv` to manage a Python 3.12 virtual environment and installs PyTorch / Transformers / Pillow / NumPy plus Depth Anything 3 runtime dependencies.
- **Vercel** as the documented deployment target (no Dockerfile or CI YAML present).

## Key files and packages

- `package.json` — all npm scripts: `dev`, `build`, `start`, `lint`, `db:*`, and data-prep tasks (`data:add-hand-subject-lists`, `data:apr-lists`, `data:hand-subjects`, `data:music-hand-subjects`, `data:import-local-lists`).
- `next.config.ts` — enables Turbopack, disables Next.js image optimization (`images.unoptimized = true`), and whitelists Cloudflare R2 and Google user-content hosts for remote images.
- `drizzle.config.ts` — points Drizzle at `./src/db/schema.ts`, outputs migrations to `./drizzle`, dialect `postgresql`, reads `DATABASE_URL` from `.env.local`.
- `scripts/*.ts` — one-off Node/tsx scripts invoked via `npm run <name>` for DB setup, migration, data import, list building, and blob repair.
- `scripts/image-pipeline/setup.sh` — bootstraps the Python env with `uv venv --python 3.12`, installs ML deps, and verifies imports.
- `drizzle/0000_*.sql … 0005_*.sql` — committed migration SQL files (the canonical source of truth for the database schema).
- `AGENTS.md` — enforces that before finishing any DB task, both `npm run dev` and production deployment must work from committed migrations only.

## Architecture and conventions

### Build flow

1. **Development**: `npm run dev` runs `scripts/db-setup.ts`, then `scripts/migrate.ts`, then `next dev`. This ensures the local DB schema matches the code on every start.
2. **Production build**: `npm run build` runs the same DB setup + migration steps, then `next build`. There is no separate bundler step — Next.js handles everything.
3. **Runtime**: `npm start` runs `next start` (Node server serving the built output).
4. **Linting**: `npm run lint` invokes ESLint (configured via `eslint.config.mjs`).

### Database migrations

- Schema lives in `src/db/schema.ts`.
- Migrations are generated with `npm run db:generate` → writes into `drizzle/<number>_<slug>.sql`.
- Applied locally with `npm run db:push` (Drizzle pushes directly) or via `scripts/migrate.ts` during `dev`/`build`.
- Production deployments rely on committing migrations to git and running them before the app starts (per `AGENTS.md`).

### Image processing pipeline

- Separate from the Node build. Run `bash scripts/image-pipeline/setup.sh` to create a `scripts/image-pipeline/.venv` with Python 3.12 and install torch/torchvision/transformers/pillow/numpy/einops/kornia/timm/omegaconf/pyyaml/imageio/trimesh/e3nn/addict/plyfile/matplotlib.
- Depth Anything 3 is **not** pip-installed because its `xformers` dependency cannot build on macOS; instead `pipeline.py` clones the repo lazily into `scripts/image-pipeline/.cache/depth-anything-3` and shims `xformers`.
- Executed as `scripts/image-pipeline/.venv/bin/python scripts/image-pipeline/pipeline.py <list-slug> ...`.

### Deployment

- No Dockerfile, `docker-compose.yml`, or GitHub Actions workflow exists in the repository.
- The README documents deploying to **Vercel** using the standard Next.js/Vercel flow.
- Environment variables referenced include `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN` (server-only, marked Sensitive in Vercel), and others loaded via `dotenv`.

## Conventions and constraints

- **DB state must be reproducible from migrations only**: per `AGENTS.md`, before finishing any DB-related task you must verify that `npm run dev` and production deployment both work from committed migrations only. This makes the `drizzle/` SQL files the authoritative source of truth.
- **Migrations are versioned numerically**: each file is named `<number>_<descriptive_slug>.sql` (e.g. `0000_round_shaman.sql`), matching Drizzle's default naming convention.
- **Scripts use `npx tsx`**: data/prep scripts are executed through `npx tsx scripts/...` rather than being compiled ahead of time, keeping the build fast and avoiding a separate TS compilation step.
- **Image optimization is disabled**: `next.config.ts` sets `images.unoptimized = true`, so images are served as-is (likely because they come from external R2/GCS URLs).
- **Remote image domains are whitelisted**: only `*.r2.cloudflarestorage.com`, `*.r2.dev`, and `lh3.googleusercontent.com` are allowed for `next/image`.
- **Python toolchain pinned to uv + Python 3.12**: `setup.sh` requires `uv` and explicitly creates a 3.12 venv; it exits if `uv` is missing.