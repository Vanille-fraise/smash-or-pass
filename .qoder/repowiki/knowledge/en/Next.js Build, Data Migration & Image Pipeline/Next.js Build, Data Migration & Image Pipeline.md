---
kind: build_system
name: Next.js Build, Data Migration & Image Pipeline
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - AGENTS.md
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/pipeline.py
---

## What system/approach is used

The project is a **Next.js 16** application built and shipped via the standard Next.js toolchain. There are no custom Makefiles or Dockerfiles; build orchestration lives in `package.json` scripts and a small Python image-processing pipeline under `scripts/image-pipeline/`. Deployment is documented as targeting **Vercel** (see README.md), with environment variables configured there.

## Key files and packages

- `package.json` — defines all npm scripts (`dev`, `build`, `start`, `lint`, `db:*`, `data:*`) and pins dependencies including `next@16.0.10`, `drizzle-kit`, `eslint`, `tailwindcss`, `typescript`, etc.
- `next.config.ts` — enables Turbopack (`turbopack.root = PROJECT_ROOT`) and disables Next.js image optimization (`images.unoptimized: true`) while whitelisting Cloudflare R2 and Google user-content hostnames for remote images.
- `drizzle.config.ts` — configures Drizzle Kit to read schema from `src/db/schema.ts`, output migrations into `./drizzle`, target PostgreSQL, and load `DATABASE_URL` from `.env.local`.
- `drizzle/` — committed migration SQL files (`0000_*.sql` … `0006_*.sql`) and snapshots (`meta/*.json`, `_journal.json`).
- `scripts/*.ts` / `scripts/*.mjs` / `scripts/*.py` — data import, list building, DB setup/migration, and image-upscaling utilities invoked by npm scripts.
- `scripts/image-pipeline/setup.sh` — bootstraps a Python 3.12 virtual environment via `uv`, installs ML dependencies (torch, transformers, pillow, numpy, etc.), and verifies imports before running `pipeline.py`.
- `AGENTS.md` — documents the enforced database change workflow (never use `drizzle-kit push` in normal dev; always generate and commit migrations; verify both `npm run dev` and production deployment work from committed migrations only).

## Architecture and conventions

### Build flow

- `npm run dev` runs `scripts/db-setup.ts` then `scripts/migrate.ts` before starting `next dev`.
- `npm run build` runs the same DB setup + migration steps, then invokes `next build`.
- This ensures that every development and production build applies the committed Drizzle migrations against the configured PostgreSQL instance before the app starts.

### Database migration flow

- Schema source of truth: `src/db/schema.ts`.
- Migrations are generated with `npm run db:generate` → outputs land in `drizzle/` plus `drizzle/meta/` snapshots.
- Applied at runtime via `scripts/migrate.ts` (called by `dev`/`build`); locally pushed-only recovery uses `npm run db:push` but is explicitly discouraged per `AGENTS.md`.
- `drizzle-kit studio` is available for interactive inspection.

### Data scripts

A family of `scripts/*.ts` / `scripts/*.mjs` / `scripts/*.py` scripts is exposed through npm script aliases:
- `npm run data:add-hand-subject-lists`
- `npm run data:apr-lists`
- `npm run data:hand-subjects`
- `npm run data:import-local-lists`
- `npm run data:music-hand-subjects`
These are standalone Node/Python jobs that populate or transform data consumed by the app.

### Image processing pipeline

- `scripts/image-pipeline/pipeline.py` performs parallax / depth-based image processing.
- `scripts/image-pipeline/setup.sh` creates a `uv`-managed venv at `scripts/image-pipeline/.venv`, pins Python 3.12, installs torch/torchvision/transformers/safetensors/pillow/numpy/einops/kornia/timm/omegaconf/pyyaml/imageio/trimesh/e3nn/addict/plyfile/matplotlib, and lazily clones Depth Anything 3 sources into `.cache/depth-anything-3` on first run (avoiding macOS xformers build issues).
- The pipeline is invoked directly via the venv's Python binary after setup.

### Configuration

- Environment variables are loaded via `dotenv` in Drizzle config and expected at runtime (e.g., `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN` per README.md).
- Next.js image optimization is disabled so images can be served directly from Cloudflare R2 without preprocessing.

## Conventions and constraints

- **Migrations must be committed**: Per `AGENTS.md`, never rely on `drizzle-kit push` during normal development; always generate and commit migration files in `drizzle/` and `drizzle/meta/`, then verify both `npm run dev` and production deployment work from those committed migrations alone.
- **DB push is exceptional only**: `db:push` is reserved for local-only recovery or prototyping, not as a substitute for generating migrations.
- **Build reproducibility**: `dev` and `build` both pre-run DB setup and migration scripts, ensuring the app never starts against an out-of-sync schema.
- **No custom CI/Docker**: No GitHub Actions workflows, Dockerfiles, or Makefiles were found in the repository; deployment is documented as Vercel with environment variables set in the platform.
- **Turbopack enabled**: `next.config.ts` sets `turbopack.root` to the project root, so builds and dev use Turbopack.
- **Image handling**: Remote images are allowed only from `*.r2.cloudflarestorage.com`, `*.r2.dev`, and `lh3.googleusercontent.com`; local images are unoptimized.