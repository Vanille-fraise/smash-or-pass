---
kind: build_system
name: Next.js + Vercel Build, Database Migration, and Modal Image Pipeline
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
    - scripts/image-pipeline/modal/modal_app.py
    - src/lib/cardImagePipeline.ts
    - AGENTS.md
    - README.md
---

## Build System Overview

This is a Next.js 16 application deployed to **Vercel**. There are no Makefiles, Dockerfiles, or CI pipeline files in the repository; build orchestration lives entirely in `package.json` scripts and a small set of Node/TypeScript scripts under `scripts/`, with an auxiliary Python-based image-processing pipeline deployed separately on **Modal**.

### Application build & dev flow

- `npm run dev` runs `scripts/db-setup.ts`, then `scripts/migrate.ts`, then `next dev`. This ensures the database schema is pushed and migrations applied before the dev server starts.
- `npm run build` runs the same DB setup/migration sequence, then `next build`. The production build therefore depends on having valid `DATABASE_URL` (Neon) and any other env vars consumed by those scripts.
- `npm run start` runs `next start` for production serving.
- `next.config.ts` configures Turbopack (`turbopack.root = PROJECT_ROOT`) and disables Next.js image optimization (`images.unoptimized: true`) because images are served from Cloudflare R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) and Google user content — these remote patterns are whitelisted via `images.remotePatterns`.

### Database migration system

- Schema is defined in `src/db/schema.ts` and managed with **Drizzle ORM**.
- `drizzle.config.ts` reads `DATABASE_URL` from `.env.local`, targets a PostgreSQL dialect, and writes generated migration SQL into the `drizzle/` directory (one numbered `.sql` file per migration, e.g. `0000_round_shaman.sql`).
- `npm run db:generate` produces new migrations; `npm run db:push` pushes them to the live Neon database; `npm run db:studio` opens Drizzle Studio.
- Migrations are committed alongside code and must be runnable from a clean checkout — this is enforced by the project's author guidelines in `AGENTS.md`: "Before finishing a DB-related task, verify that `npm run dev` and production deployment both work from committed migrations only."

### Data / asset preparation scripts

The `scripts/` directory contains many one-off Node/TypeScript utilities invoked via `npm run data:*` commands:
- `build-apr-lists.ts`, `add-hand-subject-lists.ts`, `download-hand-subjects.ts`, `backfill-card-images.ts`, `foreground-backfill.ts`, `import-local-lists-to-db.ts`, `build-music-hand-subjects.ts`, etc.
- These are not part of the standard `dev`/`build` lifecycle; they are developer tools for seeding and backfilling the database and storage buckets.

### Image processing pipeline (separate deploy)

A heavy GPU-backed image-processing pipeline lives under `scripts/image-pipeline/`:
- `setup.sh` creates a Python 3.12 virtual environment using **uv**, installs PyTorch/TensorFlow-style dependencies (torch, torchvision, transformers, pillow, numpy, plus Depth Anything 3 runtime deps), and lazily clones the official Depth Anything 3 repo into `.cache/depth-anything-3` on first run to avoid macOS build issues with `xformers`.
- `pipeline.py` is the entry point; `modal_app.py` wraps it as a Modal serverless web endpoint.
- Deployment is done locally with `modal deploy scripts/image-pipeline/modal/modal_app.py`; the printed URL is stored in `CARD_IMAGE_MODAL_URL` and called from the Next.js app at runtime via `src/lib/cardImagePipeline.ts`.
- Model weights are cached on a Modal volume named `card-image-models` so cold starts skip re-downloading.

### Environment & secrets

- Local development uses `.env.local` (gitignored). Production secrets are configured in Vercel and Modal.
- Required Vercel env vars include `DATABASE_URL` (Neon), `BLOB_READ_WRITE_TOKEN` (Vercel Blob, marked Sensitive), and optionally `CARD_IMAGE_MODAL_URL` / `CARD_IMAGE_MODAL_SECRET` for the image pipeline.
- Modal-specific credentials (`MODAL_TOKEN_ID`, `MODAL_TOKEN_SECRET`) are local-only and must never be added to Vercel.
- Cloudflare R2 upload requires Object Read & Write scope on the token; mis-scoped tokens produce a distinctive `403 AccessDenied` on signed operations while public GET still returns 200.

### Conventions & constraints

- No containerization or CI YAML is present; deployment is assumed to be Vercel's built-in Git integration.
- Database migrations are the single source of truth for schema changes and must be forward-only, numbered SQL files under `drizzle/`.
- The build is intentionally simple: `next build` is the canonical artifact generator; everything else (DB setup, data seeding, image processing) is opt-in via explicit `npm run` commands.
- Turbopack is enabled for both dev and build via `next.config.ts`.