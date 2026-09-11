---
kind: build_system
name: Next.js + Drizzle Build, Data Pipeline & Vercel/Modal Deployment
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - AGENTS.md
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/modal/modal_app.py
    - scripts/db-setup.ts
    - scripts/migrate.ts
    - scripts/backfill-card-images.ts
    - src/lib/cardImagePipeline.ts
---

## Build System Overview

Smashmaker is a Next.js 16 (React 19) application built and deployed through a minimal, script-driven pipeline with no Makefile or Dockerfile. The build surface consists of `package.json` npm scripts, a TypeScript-based database migration toolchain (Drizzle), and a separate Python image-processing pipeline deployed to Modal serverless GPUs.

### Core Build Scripts (`package.json`)
- `npm run dev` — runs `scripts/db-setup.ts`, then `scripts/migrate.ts` (Drizzle migrations), then `next dev`. Development always applies committed migrations before starting the dev server.
- `npm run build` — runs `scripts/db-setup.ts` and `scripts/migrate.ts` first, then `next build`. Production builds apply migrations as part of the build step.
- `npm run start` — `next start` for production runtime.
- `npm run lint` — ESLint via `eslint.config.mjs`.
- Data ingestion scripts are exposed under `data:*` (`data:add-hand-subject-lists`, `data:apr-lists`, `data:backfill-card-images`, `data:hand-subjects`, `data:music-hand-subjects`, `data:import-local-lists`).
- Database commands: `db:push` (`drizzle-kit push`), `db:generate` (`drizzle-kit generate`), `db:setup` (`scripts/db-setup.ts`), `db:studio` (`drizzle-kit studio`).

### Next.js Configuration
- `next.config.ts` enables Turbopack (`turbopack.root = PROJECT_ROOT`) and disables Next.js image optimization (`images.unoptimized: true`) because images are served from Cloudflare R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) and Google user content (`lh3.googleusercontent.com`), which are whitelisted via `remotePatterns`.
- No custom webpack config; the project relies on Next.js defaults plus PostCSS/Tailwind v4 (`postcss.config.mjs`, `@tailwindcss/postcss`).

### Database Build/Migration Flow
- Schema lives in `src/db/schema.ts`; migrations are generated into `drizzle/*.sql` with snapshots in `drizzle/meta/`.
- `drizzle.config.ts` reads `.env.local` for `DATABASE_URL` and targets PostgreSQL.
- Enforced convention (documented in `AGENTS.md`): never use `drizzle-kit push` as normal development; schema changes must be reflected by committed SQL migrations. `db:push` is reserved for exceptional local recovery only. Before finishing DB tasks, verify both `npm run dev` and production deployment work from committed migrations alone.

### Image Processing Pipeline (Separate Build Surface)
- Heavy image processing (background classification, Lucida matting, Depth-Anything-3 depth, color/depth scalar precompute) runs on Modal serverless GPUs (L4), defined in `scripts/image-pipeline/modal/modal_app.py`.
- Local setup uses `uv` (Astral) with a pinned Python 3.12 virtualenv at `scripts/image-pipeline/.venv`, installed via `scripts/image-pipeline/setup.sh`. Dependencies include torch, torchvision, transformers, safetensors, pillow, numpy, einops, kornia, timm, omegaconf, pyyaml, imageio, trimesh, e3nn, addict, plyfile, matplotlib.
- Depth-Anything-3 is NOT pip-installed; its source is cloned lazily into `scripts/image-pipeline/.cache/depth-anything-3` on first run, with an xformers shim applied due to a macOS build issue.
- The Next.js app orchestrates this pipeline via `src/lib/cardImagePipeline.ts` (`processCards()`): presigns R2 uploads, submits batches to Modal, polls results, and upserts `card_images` rows.
- The pipeline is triggered automatically when a list becomes `verified` (via `src/app/api/moderation/check-list/route.ts` `after()` hook) and can be re-run locally via `scripts/backfill-card-images.ts` (`npm run data:backfill-card-images`).

### Deployment Model
- **Vercel**: The project is a standard Next.js app intended for Vercel deployment (README references `vercel/new`). Environment variables like `BLOB_READ_WRITE_TOKEN`, `CARD_IMAGE_MODAL_URL`, `CARD_IMAGE_MODAL_SECRET`, `DATABASE_URL`, and `CLOUDFLARE_R2_*` tokens are configured in the platform. No `vercel.json` or GitHub Actions CI file exists in the repo; deployment appears to be driven by Vercel's Git integration.
- **Modal**: The image pipeline is deployed separately with `modal deploy scripts/image-pipeline/modal/modal_app.py`. Credentials (`MODAL_TOKEN_ID`, `MODAL_TOKEN_SECRET`) live in `.env.local` and are explicitly excluded from Vercel. A Modal secret named `card-image-pipeline` containing `PROCESS_ENDPOINT_SECRET` must match `CARD_IMAGE_MODAL_SECRET`.
- **No containerization**: There is no Dockerfile or docker-compose; the Node runtime is managed by Vercel and the Python pipeline by Modal.

### Conventions Observed
- Migrations are versioned numerically (`0000_*.sql` … `0008_*.sql`) and tracked in `drizzle/meta/` snapshots.
- All heavy compute is offloaded from the Next.js runtime; the app only orchestrates and persists results.
- Preview/tuning defaults are code-generated constants written back via the TypeScript compiler API through a dev-only endpoint (`/api/preview/tuning/persist`), ensuring preview and production share the same values.
- Secrets are kept out of the repository (`.env.local`, Vercel secrets, Modal secrets); `.gitignore` excludes them.