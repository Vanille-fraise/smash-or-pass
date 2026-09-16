---
kind: build_system
name: Next.js + Vercel Build, Drizzle Migrations & Modal GPU Image Pipeline
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - scripts/image-pipeline/modal/modal_app.py
    - AGENTS.md
    - README.md
---

## Build System Overview

This Next.js 16 application uses a hybrid build/deploy model: the web app is built and deployed on **Vercel**, while heavy image processing runs on **Modal serverless GPUs** (L4) as a separate service. There are no Makefiles, Dockerfiles, or CI pipelines in the repo — build orchestration lives entirely in `package.json` scripts and a single Python-based Modal deployment.

## Web App Build & Dev Flow

- **Framework**: Next.js 16 with Turbopack enabled (`next.config.ts` sets `turbopack.root`).
- **Scripts** (`package.json`):
  - `npm run dev` → runs `scripts/db-setup.ts`, then `scripts/migrate.ts`, then `next dev`. Development requires a local DB setup before the dev server starts.
  - `npm run build` → runs `scripts/db-setup.ts` and `scripts/migrate.ts` first, then `next build`. The build step executes database migrations at build time so the production bundle assumes the schema is current.
  - `npm run start` → `next start` for production runtime.
  - `npm run db:push` / `db:generate` / `db:studio` → Drizzle Kit commands for schema management.
  - Data pipeline scripts exposed via `data:*` npm scripts (e.g., `data:apr-lists`, `data:hand-subjects`, `data:import-local-lists`) — all invoked via `npx tsx scripts/*.ts`.
- **Image optimization disabled**: `images.unoptimized = true` in `next.config.ts`; images are served from Cloudflare R2 and Googleusercontent via `remotePatterns` instead of being processed by Next.
- **Linting**: ESLint 9 via `eslint.config.mjs` and `eslint-config-next`.
- **Styling**: Tailwind CSS v4 with `@tailwindcss/postcss` PostCSS plugin.
- **TypeScript**: `tsconfig.json` at root; types for React 19, Three.js, etc.

## Database Migration Build Step

- Schema source: `src/db/schema.ts`.
- Migrations live under `drizzle/` as numbered SQL files (`0000_round_shaman.sql` … `0008_sweet_white_queen.sql`) plus `drizzle/meta/_journal.json` tracking state.
- `drizzle.config.ts` reads `DATABASE_URL` from `.env.local` and points to PostgreSQL dialect.
- **Build-time migration enforcement**: Both `dev` and `build` scripts call `scripts/migrate.ts` before starting/building, ensuring the running code always has an up-to-date schema. The AGENTS.md rule states that DB-related tasks must be verified against "production deployment both work from committed migrations only" — meaning new schema changes must ship as a committed migration file, not rely on `db:push` alone.

## Image Processing Pipeline (Modal)

The heavy image processing (background classification, Lucida background removal, Depth-Anything-3 depth estimation, color/depth scalar precomputation, and R2 uploads) is **not part of the Next.js build**. It is a separate Python FastAPI service deployed to Modal:

- **Entry point**: `scripts/image-pipeline/modal/modal_app.py` defines a `modal.App("card-image-pipeline")` with three functions:
  - `process_batch` (GPU L4, `max_containers=1`, 600s timeout) — processes up to 100 images per call, loading models once per container.
  - `run_list` (CPU orchestrator) — slices a list into `SERVER_CHUNK=100` chunks and feeds them back-to-back to `process_batch` with depth-1 pipelining so the warm GPU never idles between chunks.
  - `web` (`@modal.asgi_app()`) — FastAPI front exposing `POST /accept` (bearer-guarded via `PROCESS_ENDPOINT_SECRET`) and `GET /result/{call_id}` polling endpoint.
- **Container image**: Debian Slim Python 3.12 with torch, torchvision, transformers, safetensors, pillow, numpy, kornia, timm, opencv-python-headless, fastapi, uvicorn, plus a one-time clone of the Depth-Anything-3 source repo. Model weights are cached on a persistent Modal Volume named `card-image-models` mounted at `/models` (`HF_HOME=/models`).
- **Deployment**: `modal deploy scripts/image-pipeline/modal/modal_app.py` — credentials (`MODAL_TOKEN_ID`, `MODAL_TOKEN_SECRET`) are local-only and must NOT be added to Vercel.
- **Cost safety**: Per-call watchdog budget (`STARTUP_S + AVG_PER_IMAGE_S * n * BUDGET_BUFFER + BUDGET_GRACE_S`) hard-kills containers exceeding ~515s for cold-start batches; `scaledown_window=3` for GPU worker and `scaledown_window=10` for CPU front ensure idle containers are reclaimed quickly.
- **R2 integration**: The pipeline PUTs foreground PNGs and depth PNGs to presigned URLs supplied by the caller; it never holds long-lived R2 credentials. The caller's `CLOUDFLARE_R2_*` token must have Object Read & Write scope.

## Deployment Targets

- **Web app**: Vercel (Next.js default). Environment variables include `CARD_IMAGE_MODAL_URL`, `CARD_IMAGE_MODAL_SECRET`, `DATABASE_URL` (Neon), `BLOB_READ_WRITE_TOKEN` (Vercel Blob), and `CLOUDFLARE_R2_*` tokens. The README documents Vercel-specific secret handling (marking `BLOB_READ_WRITE_TOKEN` as Sensitive).
- **Image pipeline**: Separate Modal deployment via `modal deploy`. The Next.js server calls the Modal endpoint over HTTPS; the two services share no runtime environment.
- **No CI/CD**: No GitHub Actions, Jenkins, or other CI configuration found. The AGENTS.md workflow describes a manual verification loop (`npm run dev` + production deployment from committed migrations only) rather than automated CI.

## Key Conventions

1. **Migrations ship as committed SQL files** under `drizzle/` — never rely on `db:push` for production.
2. **Heavy computation is offloaded** — the Next.js build and runtime do no image processing; all ML inference runs on Modal GPU.
3. **Build scripts are thin wrappers** around `tsx` invocations of TypeScript scripts in `scripts/`; there is no custom build toolchain beyond Next.js.
4. **Environment separation**: `.env.local` is gitignored; Modal credentials stay local-only, Vercel secrets are configured in the Vercel dashboard.
5. **Turbopack** is enabled for development builds via `next.config.ts`.