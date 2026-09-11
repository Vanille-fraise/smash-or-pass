---
kind: build_system
name: Next.js + Drizzle Build, Modal Image Pipeline & Vercel Deployment
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - scripts/migrate.ts
    - scripts/db-setup.ts
    - scripts/backfill-card-images.ts
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/modal/modal_app.py
    - AGENTS.md
    - README.md
---

## What system/approach is used

The project is a Next.js 16 (React 19) application built and deployed to **Vercel**. The build pipeline is driven entirely by `package.json` npm scripts plus a Node/TypeScript toolchain; there are no Makefiles or shell-based build scripts at the repository root. Database migrations are managed with **Drizzle Kit** (`drizzle-kit push/generate/studio`) against a Neon PostgreSQL instance, with migration SQL committed under `drizzle/`. A separate Python image-processing pipeline runs on **Modal serverless GPU** (L4) and is deployed via the `modal deploy` CLI from `scripts/image-pipeline/modal/modal_app.py`; it is not part of the Next.js build but is invoked by the app at runtime.

## Key files and packages

- `package.json` — defines all entry points: `dev`, `build`, `start`, `lint`, `db:*`, and data-prep tasks (`data:add-hand-subject-lists`, `data:apr-lists`, `data:backfill-card-images`, `data:hand-subjects`, `data:import-local-lists`, `data:music-hand-subjects`).
- `next.config.ts` — enables Turbopack (`turbopack.root`), disables Next.js image optimization (`images.unoptimized: true`), and whitelists Cloudflare R2 and Google user-content hostnames for remote images.
- `drizzle.config.ts` — points Drizzle Kit at `./src/db/schema.ts`, outputs migrations to `./drizzle`, dialect `postgresql`, credentials from `DATABASE_URL` in `.env.local`.
- `scripts/*.ts` — TypeScript utilities invoked via `npm run data:*` and `npm run db:*` (e.g. `scripts/migrate.ts`, `scripts/db-setup.ts`, `scripts/backfill-card-images.ts`, `scripts/import-local-lists-to-db.ts`).
- `scripts/image-pipeline/setup.sh` — local Python venv bootstrap using `uv` (Python 3.12); installs torch/torchvision/transformers/pillow/numpy/einops/kornia/timm/omegaconf/pyyaml/imageio/trimesh/e3nn/addict/plyfile/matplotlib.
- `scripts/image-pipeline/modal/modal_app.py` — production Modal FastAPI web front (`POST /accept`, `GET /result/{call_id}`) that orchestrates a single L4 GPU worker (`process_batch`) via a CPU orchestrator (`run_list`), chunking lists into `SERVER_CHUNK=100` items and polling until complete.
- `AGENTS.md` — authoritative workflow docs covering DB migration discipline, preview defaults persistence, and the full Modal image-pipeline deployment/cost-safety model.
- `README.md` — documents Vercel env vars (`BLOB_READ_WRITE_TOKEN`, `CARD_IMAGE_MODAL_URL`, `CARD_IMAGE_MODAL_SECRET`, `MODAL_TOKEN_ID`/`MODAL_TOKEN_SECRET`, `DATABASE_URL`, `CLOUDFLARE_R2_*`).

## Architecture and conventions

### Next.js build & dev flow
- `npm run dev` first runs `scripts/db-setup.ts` then `scripts/migrate.ts` before starting `next dev`. This ensures the database schema is up-to-date from committed migrations before the dev server boots.
- `npm run build` runs the same two setup steps then `next build`. Production deployments on Vercel use the same script surface; the README points to Vercel's standard Next.js deployment.
- Images are served unoptimized (`images.unoptimized: true`) because card artwork is fetched from Cloudflare R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) and Google user content — Next.js image optimization cannot rewrite those origins.
- Turbopack is enabled for development builds via `turbopack.root` set to `process.cwd()`.

### Database migration convention
- Schema lives in `src/db/schema.ts`; generated SQL migrations live in `drizzle/` and snapshots in `drizzle/meta/`.
- `drizzle-kit push` is explicitly reserved for exceptional local-only recovery or prototyping; normal development and production must use committed migrations only. After editing the schema, you must generate and commit the corresponding migration files and verify both `npm run dev` and production deployment work from committed migrations alone.
- `drizzle-kit generate` produces new migrations; `drizzle-kit studio` opens the interactive DB editor.

### Image processing pipeline (Modal)
- Heavy image processing (background classification, Lucida background removal, Depth-Anything-3 depth estimation, color/depth scalar precomputation) runs exclusively on Modal serverless GPU; the Next.js app never performs this work locally or on Vercel.
- The Modal app exposes a FastAPI web front guarded by a bearer token (`PROCESS_ENDPOINT_SECRET` stored as a Modal secret named `card-image-pipeline`). Clients POST `{items}` to `/accept`, receive a `call_id`, then poll `GET /result/{call_id}` until status is 200 (done) or an error.
- `run_list` slices any list into chunks of `SERVER_CHUNK=100` and feeds them back-to-back to a single `process_batch` GPU function (`max_containers=1`, `gpu="L4"`, `timeout=600`). A per-call watchdog (`STARTUP_S=30s`, `AVG_PER_IMAGE_S=4s`, `BUDGET_BUFFER=1.2`, `BUDGET_GRACE_S=5s`) hard-kills the container if a batch exceeds its budget, preventing runaway billing.
- Model weights are cached on a persistent Modal Volume named `card-image-models` mounted at `/models` (`HF_HOME=/models`), so cold starts read from cache instead of re-downloading multi-GB models.
- Outputs: foreground and depth PNGs are PUT directly to Cloudflare R2 via presigned URLs supplied by the caller; scalars (`colorStats`, `depthMin`, `depthRange`, `kind`, `width`, `height`, `status`) are returned as JSON and persisted by the TypeScript caller into the `card_images` table.
- The legacy local macOS pipeline (`scripts/image-pipeline/pipeline.py` + `setup.sh`) is kept only as reference; production uses the Modal endpoint.

### Environment & secrets
- Local secrets go in `.env.local` (never committed): `MODAL_TOKEN_ID`/`MODAL_TOKEN_SECRET` (local `modal deploy` only), `CARD_IMAGE_MODAL_URL`/`CARD_IMAGE_MODAL_SECRET` (consumed by the Next.js server), `DATABASE_URL` (Neon), `CLOUDFLARE_R2_*` tokens (must have Object Read & Write on the target bucket).
- On Vercel, `BLOB_READ_WRITE_TOKEN` is configured as a Sensitive environment variable for upload token generation and blob deletion.

## Conventions and constraints

- **Migrations-first DB workflow**: never rely on `drizzle-kit push` during normal development; always generate and commit migration SQL. Verify both `npm run dev` and production deployment work from committed migrations only.
- **No gradients in UI**: styling must reuse existing colors; gradients are prohibited everywhere in the app and generated outputs.
- **Preview defaults are production defaults**: values tuned through the dev-only TuningPanel are written back into source code via the TypeScript compiler API (`writeDefaults.ts`); they are not runtime-only overrides.
- **Image processing is offloaded**: heavy image processing must never run locally or on Vercel/Next.js; the app only orchestrates and persists results.
- **Modal cost safety**: `max_containers=1` on both the GPU worker and orchestrator; short `scaledown_window` (3s GPU/orchestrator, 10s web front); per-call watchdog with hard kill; real `opencv-python-headless` installed (no cv2 stubbing); async job + poll transport to avoid Modal's 150s HTTP cap.
- **R2 token scope**: `CLOUDFLARE_R2_*` must grant Object Read & Write; a read-only token causes silent 403 failures on presigned PUT while public GET still returns 200 — that asymmetry is the diagnostic signature.