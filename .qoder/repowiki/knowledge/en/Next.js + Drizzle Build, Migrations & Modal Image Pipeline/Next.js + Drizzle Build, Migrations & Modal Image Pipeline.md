---
kind: build_system
name: Next.js + Drizzle Build, Migrations & Modal Image Pipeline
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - AGENTS.md
    - README.md
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/modal/modal_app.py
---

## What system/approach is used

The project is a **Next.js 16 App Router** application deployed to **Vercel**. The build and development workflow is driven entirely by `npm` scripts in `package.json`, with no Makefile or shell-based build orchestration at the repo root. Database schema evolution uses **Drizzle Kit** (PostgreSQL dialect) with versioned SQL migrations under `drizzle/`. Heavy image processing (background classification, Lucida matting, Depth-Anything-3 depth, color/depth scalar precompute) runs off the app server on **Modal serverless GPUs**, orchestrated from TypeScript via `src/lib/cardImagePipeline.ts`.

## Key files and packages

- `package.json` — defines all build/dev/data/db scripts (`dev`, `build`, `start`, `lint`, `db:push`, `db:generate`, `db:studio`, plus `data:*` helpers).
- `next.config.ts` — Next.js config enabling Turbopack, disabling image optimization (`unoptimized: true`), and whitelisting R2 / Google user-content remote image patterns.
- `drizzle.config.ts` — Drizzle Kit configuration pointing at `./src/db/schema.ts`, outputting migrations into `./drizzle`, using PostgreSQL credentials from `DATABASE_URL` (loaded via dotenv from `.env.local`).
- `scripts/image-pipeline/setup.sh` — Python venv bootstrap for the legacy local GPU pipeline (requires `uv` and Python 3.12); installs torch/torchvision/transformers/einops/kornia/timm etc., then lazily clones Depth-Anything-3 sources.
- `scripts/image-pipeline/modal/modal_app.py` — Modal serverless endpoint that receives images, runs the full parallax-precompute pipeline, PUTs results to Cloudflare R2 via presigned URLs, and returns scalars as JSON.
- `AGENTS.md` — documents the enforced database change workflow (never use `drizzle-kit push` in normal dev; generate and commit migrations; verify both `npm run dev` and production deployment work from committed migrations only) and the Modal image-pipeline contract.
- `README.md` — describes Vercel deployment, Blob storage secrets, and the Modal endpoint setup.

## Architecture and conventions

### Application build
- `npm run dev` first runs `scripts/db-setup.ts`, then `scripts/migrate.ts`, then starts `next dev`.
- `npm run build` runs the same DB setup and migration steps before invoking `next build`.
- Linting is delegated to ESLint via `npm run lint` (configured in `eslint.config.mjs`).
- Turbopack is enabled through the Next.js config with `turbopack.root` set to `process.cwd()`.

### Database migrations
- Schema lives in `src/db/schema.ts`; Drizzle generates SQL migrations into `drizzle/` and snapshots into `drizzle/meta/`.
- The enforced convention (from `AGENTS.md`) is that **production and local dev both run committed migrations only**; `drizzle-kit push` is reserved for exceptional local recovery/prototyping, never as part of normal startup.
- `db:generate` produces new migrations; `db:push` pushes schema directly to the connected DB without generating SQL files.
- Migration order is tracked by numbered files (`0000_round_shaman.sql` … `0007_breezy_bedlam.sql`) and `_journal.json`.

### Data preparation scripts
- `scripts/*.ts` are invoked via `npm run data:*` aliases (e.g. `data:add-hand-subject-lists`, `data:apr-lists`, `data:backfill-card-images`, `data:hand-subjects`, `data:music-hand-subjects`, `data:import-local-lists`).
- These scripts use `tsx` to run TypeScript directly against the Neon/Drizzle database and Cloudflare R2.

### Image-processing pipeline
- The heavy GPU workload is isolated from the Next.js runtime: it runs exclusively on Modal serverless GPUs (L4). The Next.js app only orchestrates by presigning R2 uploads, calling the Modal `POST /process` endpoint (bearer-guarded), and upserting results into the `card_images` table.
- Local macOS MPS-based pipeline (`scripts/image-pipeline/pipeline.py` + `setup.sh`) is kept as reference but superseded for production.
- Model weights are cached on a Modal volume named `card-image-models`; model cloning happens lazily on first run.

### Deployment
- Deploy target is **Vercel** (per README). Environment variables include `DATABASE_URL`, `CLOUDFLARE_R2_*`, `BLOB_READ_WRITE_TOKEN`, `CARD_IMAGE_MODAL_URL`, `CARD_IMAGE_MODAL_SECRET`, and Firebase/Nodemailer keys.
- Modal endpoints are deployed locally via `modal deploy scripts/image-pipeline/modal/modal_app.py` and referenced by the app through `CARD_IMAGE_MODAL_URL`.
- No Dockerfile, Makefile, or CI YAML was found in the repository; deployment relies on Vercel's native Next.js integration and the Modal CLI.

## Conventions and constraints

- **Database changes must be committed as migrations.** Per `AGENTS.md`: never rely on `drizzle-kit push` during normal development; always generate and commit corresponding files in `drizzle/` and `drizzle/meta/`; review generated SQL for required backfills; keep artifacts clean (no duplicate snapshots/migrations); verify both `npm run dev` and production deployment work from committed migrations only.
- **Heavy image processing never runs in the app server.** Per `AGENTS.md`: the entire card-image pipeline runs on Modal; the Next.js server and its serverless functions only orchestrate and persist results.
- **Credentials are environment-only.** `.env.local` holds `MODAL_TOKEN_ID`, `MODAL_TOKEN_SECRET`, `CARD_IMAGE_MODAL_URL`, `CARD_IMAGE_MODAL_SECRET`, `DATABASE_URL`, and R2/Blob tokens; these are never committed. On Modal, the secret `card-image-pipeline` must contain `PROCESS_ENDPOINT_SECRET` equal to `CARD_IMAGE_MODAL_SECRET`.
- **Build prerequisites:** Node.js (for Next.js/Drizzle/tsx), `uv` + Python 3.12 (for the legacy local image pipeline), and the Modal CLI (`modal deploy`).
- **Turbopack is enabled** for builds and dev via `next.config.ts`.
- **Remote images are whitelisted explicitly** in `next.config.ts` for `*.r2.cloudflarestorage.com`, `*.r2.dev`, and `lh3.googleusercontent.com`; image optimization is disabled (`unoptimized: true`).
- **Linting** is performed via `npm run lint` using ESLint configured in `eslint.config.mjs`.