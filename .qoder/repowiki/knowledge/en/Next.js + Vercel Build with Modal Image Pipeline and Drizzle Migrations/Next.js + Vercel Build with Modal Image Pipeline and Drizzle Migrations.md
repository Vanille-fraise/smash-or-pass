---
kind: build_system
name: Next.js + Vercel Build with Modal Image Pipeline and Drizzle Migrations
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - scripts/migrate.ts
    - scripts/db-setup.ts
    - scripts/image-pipeline/modal/modal_app.py
    - scripts/image-pipeline/pipeline.py
    - scripts/image-pipeline/setup.sh
    - drizzle/0000_round_shaman.sql
    - drizzle/meta/_journal.json
---

## Build & Deployment Overview

This is a Next.js 16 application deployed to **Vercel**. There are no Makefiles, Dockerfiles, or CI pipelines in the repository; build orchestration lives entirely in `package.json` scripts and a separate Python-based image processing pipeline hosted on **Modal**.

### Local development and build
- `npm run dev` runs database setup (`scripts/db-setup.ts`), applies pending migrations (`scripts/migrate.ts` via drizzle-kit), then starts `next dev`. It uses Turbopack (configured in `next.config.ts` under `turbopack.root`).
- `npm run build` performs the same DB preflight steps before invoking `next build`. Production images are built unoptimized (`images.unoptimized: true`) because the app serves images from Cloudflare R2 and Google user content via `remotePatterns`, avoiding Next's image optimization proxy.
- `npm start` runs `next start` for production serving.
- Database tooling: `drizzle-kit push`, `drizzle-kit generate`, `drizzle-kit studio` are exposed as npm scripts; `drizzle.config.ts` points at `./src/db/schema.ts` with PostgreSQL dialect and reads `DATABASE_URL` from `.env.local`.

### Asset/image processing pipeline (separate service)
Card images are processed through a dedicated **Modal serverless GPU** service defined in `scripts/image-pipeline/modal/modal_app.py`. It is not part of the Next.js build — it is deployed independently:
```
modal deploy scripts/image-pipeline/modal/modal_app.py
```
The deployment prints an HTTPS endpoint URL that must be set as `CARD_IMAGE_MODAL_URL` in the environment. The service exposes a FastAPI web front (`POST /accept`, `GET /result/{call_id}`) that accepts batches of items, spawns a CPU orchestrator (`run_list`), which slices the list into chunks of `SERVER_CHUNK = 100` and feeds them back-to-back to a single L4 GPU worker (`process_batch`). Models (Lucida background removal, Depth Anything 3) are cached on a persistent Modal volume (`card-image-models`, mounted at `/models` via `HF_HOME`) so cold starts load weights once (~15–20s) and warm containers serve subsequent chunks without reload.

The local runner lives in `scripts/image-pipeline/` (`pipeline.py`, `local_runner.py`, `setup.sh`) and mirrors the same classification, trimming, depth estimation, and stats computation logic used by the frontend (`ParallaxSwipeCard.computeImageStats` / `computeDepthStats`), ensuring identical results between local and deployed processing.

### Environment and secrets
- `.env.local` holds local-only credentials (`MODAL_TOKEN_ID`, `MODAL_TOKEN_SECRET`, `DATABASE_URL`, `CARD_IMAGE_MODAL_URL`, `CARD_IMAGE_MODAL_SECRET`). These are never committed.
- On Vercel, `BLOB_READ_WRITE_TOKEN` (for Vercel Blob), `CARD_IMAGE_MODAL_URL`, `CARD_IMAGE_MODAL_SECRET`, and `CLOUDFLARE_R2_*` tokens are configured as project environment variables. The `CARD_IMAGE_MODAL_SECRET` must match the Modal secret `PROCESS_ENDPOINT_SECRET` named `card-image-pipeline`.
- R2 presigned PUT URLs are passed per item to the Modal endpoint; the service never stores long-lived R2 credentials.

### Migration and data seeding
- Migrations live under `drizzle/` as numbered SQL files (`0000_round_shaman.sql` … `0008_sweet_white_queen.sql`) plus `drizzle/meta/_journal.json` tracking state.
- `scripts/migrate.ts` applies pending migrations using drizzle-kit against Neon (`@neondatabase/serverless`).
- Data prep scripts under `scripts/` handle bulk operations: `backfill-card-images.ts`, `foreground-backfill.ts`, `build-apr-lists.ts`, `download-hand-subjects.ts`, `import-local-lists-to-db.ts`, `add-hand-subject-lists.ts`, `build-music-hand-subjects.ts`, `repair-r2-urls.ts`, etc. These are invoked directly via `npx tsx scripts/*.ts` or via npm script aliases like `data:add-hand-subject-lists`.

### Versioning
- Application version is declared in `package.json` as `"version": "0.1.0"` (standard npm package versioning).
- The image pipeline declares its own version string `PIPELINE_VERSION = "modal-1.0.0"` and returns it in every batch result, enabling clients to detect pipeline upgrades.

### Constraints and conventions observed
- Development requires both Node.js (for Next.js) and Python 3.12+ (for the local image pipeline); the Modal container image is pinned to Debian slim with Python 3.12.
- The build does not bundle heavy ML dependencies — they live only in the Modal container image, keeping the Next.js runtime lean.
- All database schema changes go through drizzle-kit migrations; the author guidelines require verifying that `npm run dev` and production deployment work from committed migrations only.
- No Dockerfile or CI configuration exists in the repo; deployment targets are Vercel (Next.js) and Modal (image pipeline).