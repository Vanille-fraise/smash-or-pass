---
kind: build_system
name: Next.js + Drizzle Build, Data Pipeline & Modal GPU Deployment
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - scripts/image-pipeline/pipeline.py
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/modal/modal_app.py
---

## Build System Overview

This project is a Next.js 16 application (React 19) with no Makefile or Dockerfile at the repo root. The build and deployment surface is defined entirely in `package.json` scripts, supplemented by a Python-based image-processing pipeline and a serverless GPU backend on Modal.

### Node/Next.js Build
- **Dev**: `npm run dev` runs `scripts/db-setup.ts`, then `scripts/migrate.ts`, then `next dev`. It boots the database schema and migrations before starting the dev server.
- **Build**: `npm run build` runs the same DB setup/migration sequence, then `next build`. The production build uses Turbopack (`next.config.ts` sets `turbopack.root = process.cwd()`).
- **Start**: `npm start` runs `next start`.
- **Linting**: `npm run lint` invokes ESLint via `eslint.config.mjs`.
- **Image optimization** is disabled (`images.unoptimized: true`) because images are served from Cloudflare R2 and Google user content, whitelisted via `remotePatterns`.
- Dependencies are locked via `package-lock.json`; TypeScript 5 and Tailwind v4 are dev dependencies.

### Database Migration & Schema
- Drizzle ORM is used for PostgreSQL. Schema lives in `src/db/schema.ts`, migrations are generated into `drizzle/*.sql` with JSON snapshots under `drizzle/meta/`.
- `drizzle.config.ts` reads `.env.local` for `DATABASE_URL` and points at the schema.
- Scripts: `db:push` (apply schema to live DB), `db:generate` (create migration files), `db:studio` (open Drizzle Studio), `db:setup` (run `scripts/db-setup.ts`).
- Migrations are executed as part of every `dev` and `build` script via `npx tsx scripts/migrate.ts`, ensuring the app always starts against an up-to-date schema.

### Image Processing Pipeline (Local)
- Located under `scripts/image-pipeline/`.
- `pipeline.py` is a CLI that reads source images from `local-work/apr-lists/<list>/`, classifies each image (transparent / solid black-white bg / opaque), optionally runs background removal via the `egeorcun/lucida` BiRefNet model, computes depth maps via Depth Anything 3 (`depth-anything/DA3-SMALL`), and writes foreground PNGs and depth-map PNGs to `local-work/parallax/<list>/` plus a `report.json` and aggregated `manifest.json`.
- `setup.sh` creates a `uv`-managed Python 3.12 virtual environment under `scripts/image-pipeline/.venv`, installs PyTorch/TorchVision/Transformers/Pillow/numpy and DA3 runtime deps, and lazily clones the DA3 source repo into `.cache/depth-anything-3` (avoiding the macOS-incompatible `xformers` pip install by shimming it at import time).
- Device selection prefers MPS if available, otherwise falls back to CPU.

### Image Processing Pipeline (Production — Modal GPU)
- `scripts/image-pipeline/modal/modal_app.py` ports the local pipeline onto Modal serverless GPUs.
- A CPU FastAPI web front (`@modal.asgi_app()`) exposes `/accept` (POST items → returns `call_id` in <1s) and `/result/{call_id}` (poll endpoint returning 202 pending / 200 done). Authentication is enforced via a `PROCESS_ENDPOINT_SECRET` Bearer token.
- A CPU orchestrator function `run_list` slices the list into chunks of `SERVER_CHUNK=100` and feeds them back-to-back to a single L4 GPU worker `process_batch` using depth-1 pipelining so models load exactly once per list.
- Cost safety: `max_containers=1` on both functions; a watchdog thread hard-kills the container if a batch exceeds a budget derived from measured cold-start (~30s) and per-image (~4s) timings; `scaledown_window=3s` (GPU) / `10s` (web front) reclaims containers quickly after completion.
- HuggingFace weights are cached on a persistent Modal Volume named `card-image-models` mounted at `/models` (`HF_HOME=/models`); the first warm call commits newly downloaded weights to the volume.
- Outputs are uploaded to Cloudflare R2 via presigned PUT URLs supplied by the caller; the service never stores credentials.
- Deploy command: `modal deploy scripts/image-pipeline/modal/modal_app.py` (requires `modal` client ≥ 0.64 and `MODAL_TOKEN_ID`/`MODAL_TOKEN_SECRET`).

### Deployment Target
- No CI/CD pipelines, GitHub Actions, Dockerfiles, or Netlify/Vercel config files are present in the repository. The `.vercel/` directory exists but is empty. The project appears to be built locally via `next build` and deployed through Vercel's standard Git push workflow (no custom build steps configured beyond the default Next.js builder).

### Conventions & Constraints
- Every `dev` and `build` invocation must succeed against a live PostgreSQL instance reachable via `DATABASE_URL` in `.env.local`, because migrations run automatically.
- The image pipeline requires either a local `uv` + Python 3.12 environment (`scripts/image-pipeline/setup.sh`) or a deployed Modal app with `PROCESS_ENDPOINT_SECRET` configured.
- The Modal pipeline enforces a hard per-call budget and `max_containers=1` to prevent runaway GPU billing; callers must poll `/result/{call_id}` at intervals longer than the scaledown window to avoid cold starts mid-loop.
- Frontend image loading relies on `next.config.ts` `remotePatterns` allowing `*.r2.cloudflarestorage.com`, `*.r2.dev`, and `lh3.googleusercontent.com`; images outside these hosts will fail to optimize.