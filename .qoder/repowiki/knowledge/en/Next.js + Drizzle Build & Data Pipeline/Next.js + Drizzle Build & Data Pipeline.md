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
    - scripts/build-apr-lists.ts
    - scripts/download-hand-subjects.ts
    - scripts/backfill-card-images.ts
---

## Build System Overview

This repository is a Next.js 16 application (React 19) with no Makefile, Dockerfile, or CI pipeline at the root. The build and artifact management strategy is centered around npm scripts in `package.json`, Drizzle Kit for database migrations, and a standalone Python image-processing pipeline under `scripts/image-pipeline/`.

### Application Build & Dev Flow

- **Development**: `npm run dev` runs `scripts/db-setup.ts`, then `scripts/migrate.ts` via `tsx`, then starts `next dev`. This ensures the Neon PostgreSQL database schema is created and any pending migrations are applied before the dev server boots.
- **Production build**: `npm run build` runs the same DB setup and migration steps, then invokes `next build`. The output is a standard Next.js static/server bundle intended for deployment on Vercel (no custom Dockerfile).
- **Runtime**: `npm start` runs `next start` to serve the built app.
- **Turbopack**: Enabled via `next.config.ts` (`turbopack.root = PROJECT_ROOT`) for faster dev builds.
- **Image handling**: `images.unoptimized: true` disables Next.js image optimization; remote images are allowed only from `*.r2.cloudflarestorage.com`, `*.r2.dev`, and `lh3.googleusercontent.com` — matching the project's Cloudflare R2 storage backend.

### Database Build Integration

- Schema lives in `src/db/schema.ts`; migrations are generated into `drizzle/` as numbered SQL files (`0000_round_shaman.sql` … `0007_breezy_bedlam.sql`) plus snapshot metadata in `drizzle/meta/`.
- `drizzle.config.ts` reads `DATABASE_URL` from `.env.local` and targets a PostgreSQL dialect.
- Scripts:
  - `npm run db:generate` → generates new migration SQL files.
  - `npm run db:push` → pushes schema changes directly to the live database.
  - `npm run db:studio` → opens the Drizzle Studio UI.
  - `scripts/db-setup.ts` → creates the database if it does not exist.
  - `scripts/migrate.ts` → applies pending migrations.
- The AGENTS.md documents a required workflow: schema changes must go through `db:generate` + commit SQL, never direct `db:push` to production.

### Data & Asset Pipelines

The repo includes several TypeScript data-ingestion scripts invoked via `npm run data:*` aliases:
- `data:add-hand-subject-lists`
- `data:apr-lists` (builds game asset lists)
- `data:backfill-card-images`
- `data:hand-subjects` (downloads hand subject data)
- `data:import-local-lists`
- `data:music-hand-subjects`

These are executed with `npx tsx`, so they run against Node without a separate compilation step.

### Image Processing Pipeline (Python)

A separate Python-based image processing pipeline lives under `scripts/image-pipeline/`:
- Uses `uv` (Astral) to create an isolated venv at `scripts/image-pipeline/.venv` with Python 3.12.
- Installs PyTorch, torchvision, transformers, Pillow, NumPy, plus Depth Anything 3 runtime deps (einops, kornia, timm, omegaconf, pyyaml, imageio, trimesh, e3nn, addict, plyfile, matplotlib).
- Depth Anything 3 source is cloned lazily into `scripts/image-pipeline/.cache/depth-anything-3` on first run because its `xformers` dependency cannot be pip-installed on macOS; a shim is used per a known upstream issue.
- Entry point: `scripts/image-pipeline/pipeline.py <list-slug> [...]`.
- A Modal app (`modal/modal_app.py`) is included for cloud execution of the pipeline.

### Tooling & Linting

- ESLint 9 configured via `eslint.config.mjs` with `eslint-config-next`.
- Tailwind CSS v4 via PostCSS (`postcss.config.mjs`).
- TypeScript 5 with `tsconfig.json`.

### Versioning & Deployment

- Package version is `0.1.0` in `package.json`; no explicit release script or tag-generating tooling was found.
- No GitHub Actions, CI YAML, Dockerfile, or `vercel.json` were detected at the repository root — deployment appears to target Vercel using the default Next.js adapter.
- Environment variables (e.g., `DATABASE_URL`, R2 credentials) are expected via `.env.local` during development and platform secrets at deploy time.