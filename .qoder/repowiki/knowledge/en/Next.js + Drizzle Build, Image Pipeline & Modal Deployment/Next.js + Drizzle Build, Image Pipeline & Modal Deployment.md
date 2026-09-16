---
kind: build_system
name: Next.js + Drizzle Build, Image Pipeline & Modal Deployment
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - scripts/db-setup.ts
    - scripts/migrate.ts
    - scripts/image-pipeline/pipeline.py
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/modal/modal_app.py
---

## What system/approach is used

The project is a **Next.js 16** application (React 19) built with the Turbopack dev server and standard `next build`/`next start` lifecycle. There are no Makefiles or Dockerfiles in the repo; the build surface is defined entirely in `package.json` scripts plus a Python-based image-processing pipeline that runs outside Node.

- **Application build**: `npm run build` first runs `scripts/db-setup.ts` and `scripts/migrate.ts`, then invokes `next build`. Development (`npm run dev`) does the same DB setup before starting `next dev`.
- **Database migrations**: Drizzle ORM with `drizzle-kit`. Schema lives at `src/db/schema.ts`; SQL migration files live under `drizzle/0000_*.sql` through `0008_*.sql`, managed via `drizzle.config.ts` pointing to a PostgreSQL (Neon) database via `DATABASE_URL` from `.env.local`.
- **Image processing pipeline**: A standalone Python pipeline under `scripts/image-pipeline/` that produces per-card transparent foreground PNGs and depth maps using two Hugging Face models — `egeorcun/lucida` (BiRefNet-based background removal) and `depth-anything/DA3-SMALL` (Depth Anything v3). It classifies each source image as *transparent*, *solid-black-bg*, *solid-white-bg*, or *opaque* and applies matting only when needed.
- **Production GPU pipeline**: `scripts/image-pipeline/modal/modal_app.py` ports the exact same classification/matting/depth logic onto **Modal** (L4 GPU), exposing a FastAPI web front (`POST /accept`, `GET /result/{call_id}`) for async job orchestration with polling. It uploads results to Cloudflare R2 via presigned PUT URLs and persists HF model weights on a shared Modal Volume.
- **Deployment target**: The README and `@vercel/analytics` dependency indicate Vercel as the intended host; the app uses Next.js's default Vercel deployment conventions (no custom CI config checked in).

## Key files and packages

- `package.json` — all npm scripts (`dev`, `build`, `start`, `db:*`, `data:*`).
- `next.config.ts` — enables Turbopack root, disables Next image optimization (`images.unoptimized: true`), whitelists R2/GCS remote image hosts.
- `drizzle.config.ts` — schema path, output dir, PostgreSQL dialect, credentials from `DATABASE_URL`.
- `drizzle/*.sql` — versioned migration files (0000–0008) plus `meta/_journal.json` tracking state.
- `scripts/db-setup.ts` — idempotent migration runner against Neon via `drizzle-orm/neon-http/migrator`.
- `scripts/migrate.ts` — one-shot data migrator that imports JSON fixtures from `data/users`, `data/lists`, `data/cards`, `data/list-reviews` into the DB.
- `scripts/image-pipeline/pipeline.py` — local CPU/MPS image processor; CLI `python pipeline.py <list-slug>... [--force]`.
- `scripts/image-pipeline/setup.sh` — creates a `uv`-managed Python 3.12 venv and installs the ML stack.
- `scripts/image-pipeline/modal/modal_app.py` — Modal L4 GPU worker + FastAPI orchestrator; deploy via `modal deploy scripts/image-pipeline/modal/modal_app.py`.
- `scripts/image-pipeline/modal/__pycache__/` — cached compiled modules from the Modal image.

## Architecture and conventions

### Application build chain
```
npm run dev/build → db-setup.ts (migrate drizzle) → migrate.ts (import JSON fixtures) → next build/start
```
The DB setup step is intentionally idempotent and safe to re-run on every deploy; it catches "already exists" errors gracefully.

### Image pipeline architecture
Two parallel runners share identical classification thresholds and image math:

| Layer | Local development | Production |
|---|---|---|
| Runtime | Python 3.12 via `uv` venv, MPS/CPU | Modal Debian Slim 3.12 on L4 GPU |
| Matting | `transformers.AutoModelForImageSegmentation` (`egeorcun/lucida`) | Same, loaded once per container |
| Depth | `depth-anything/DA3-SMALL` cloned from GitHub sources at runtime | Same, cloned at image build time into `/opt/depth-anything-3` |
| Output | `local-work/parallax/<list>/<name>.png` + `<name>-depth.png` + `report.json` + `manifest.json` | Presigned R2 PUT of foreground + depth PNGs |
| Orchestration | CLI loop over lists | FastAPI `/accept` → `run_list` → chunked `process_batch` calls, polled via `/result/{call_id}` |

Both implementations mirror the frontend's `ParallaxSwipeCard.computeImageStats` / `computeDepthStats` color and depth statistics so the browser can skip its own pixel passes.

### Cost and reliability guards in the Modal pipeline
- `max_containers=1` on both GPU and CPU functions — never parallel GPUs.
- `scaledown_window=3s` (GPU) / `10s` (web front) — reclaim idle containers quickly.
- Per-call watchdog budget: `call_start + startup_s + AVG_PER_IMAGE_S * n * BUDGET_BUFFER + BUDGET_GRACE_S`; exceeded batches truncate early and hard-kill the container.
- Chunk size `SERVER_CHUNK = 100` images per GPU call; depth-1 pipelining keeps the warm GPU busy between chunks.
- Transient HTTP errors (408/425/429/5xx) retry with exponential backoff; 4xx failures fail fast.
- HF weights cached on a persistent Modal Volume (`card-image-models`) mounted at `/models`.

### Conventions and constraints
- Environment variables are read from `.env.local` by both Node scripts (`dotenv`) and the Modal app (via `PROCESS_ENDPOINT_SECRET` secret); no `.env` committed.
- Remote images must be explicitly whitelisted in `next.config.ts` `remotePatterns` (R2 `*.r2.cloudflarestorage.com`, `*.r2.dev`, Google `lh3.googleusercontent.com`).
- Next image optimization is disabled (`unoptimized: true`); images are served directly from R2.
- Database schema changes go through Drizzle migrations (`drizzle-kit generate` → new `drizzle/YYYY_name.sql` file); `db:push` pushes schema without generating files.
- Data import scripts operate on flat JSON directories under `data/` and upsert via `onConflictDoNothing` / `onConflictDoUpdate`.
- The image pipeline treats any image with ≥2% semi/fully transparent pixels as already cut out; solid black/white borders (mean luminance ≤10 or ≥245, std ≤25) trigger Lucida matting; otherwise the artwork is kept untouched and only a full-scene depth map is produced.
- No CI/CD pipelines, Dockerfiles, or Makefiles are present in the repository; deployment is expected to be done via Vercel's native Next.js integration and `modal deploy` for the image endpoint.