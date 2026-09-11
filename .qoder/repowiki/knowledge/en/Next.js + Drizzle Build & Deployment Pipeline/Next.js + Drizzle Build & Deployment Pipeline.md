---
kind: build_system
name: Next.js + Drizzle Build & Deployment Pipeline
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - scripts/migrate.ts
    - scripts/db-setup.ts
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/pipeline.py
    - scripts/image-pipeline/modal/modal_app.py
    - drizzle/_journal.json
    - AGENTS.md
    - README.md
---

## What system/approach is used

This project is a **Next.js 16 (App Router)** application built and deployed as a serverless app on **Vercel**. The build pipeline is driven entirely by `package.json` scripts executed via `npm run <script>` / `npx tsx`, with no Makefile or shell-based build orchestration at the repository root.

- **Application build**: `next build` (Next.js Turbopack enabled via `next.config.ts`).
- **Database migrations**: Drizzle ORM (`drizzle-kit`) with SQL migration files under `drizzle/`, applied automatically before dev/build/start.
- **Image processing pipeline**: A separate Python toolchain (Depth Anything 3, PyTorch, Pillow) invoked from Node scripts; it uses `uv` for environment management and deploys its inference endpoint to **Modal** serverless GPUs.
- **Deployment target**: Vercel for the Next.js app; Modal for the image-processing endpoint. No Dockerfiles or CI YAMLs are present in the repo — deployment is documented in `README.md` and `AGENTS.md`.

## Key files and packages

- `package.json` — defines all entry points: `dev`, `build`, `start`, `lint`, `db:*`, and data-prep scripts (`data:add-hand-subject-lists`, `data:apr-lists`, `data:hand-subjects`, etc.).
- `next.config.ts` — enables Turbopack (`turbopack.root`), disables Next.js image optimization (`images.unoptimized: true`), and whitelists Cloudflare R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) plus Google user content as allowed remote image sources.
- `drizzle.config.ts` — configures Drizzle Kit against a PostgreSQL database using `DATABASE_URL` from `.env.local`; schema lives at `./src/db/schema.ts`, generated migrations go to `./drizzle/`.
- `scripts/` — ad-hoc Node/TypeScript utilities run via `tsx` (e.g. `migrate.ts`, `db-setup.ts`, `download-hand-subjects.ts`, `build-apr-lists.ts`, `backfill-card-images.ts`).
- `scripts/image-pipeline/` — self-contained Python pipeline with `setup.sh` (creates a `uv` venv with Python 3.12, installs torch/torchvision/transformers/pillow/numpy/einops/kornia/timm/...), `pipeline.py`, and a Modal web app (`modal/modal_app.py`) deployed via `modal deploy`.
- `drizzle/*.sql` — versioned migration files (0000–0008) plus `_journal.json` tracking their order.
- `AGENTS.md` and `README.md` — document credential layout (`.env.local`, Vercel secrets, Modal tokens, R2 token scopes) and deployment steps.

## Architecture and conventions

### Build chain
1. `npm run dev` → runs `scripts/db-setup.ts` → runs `scripts/migrate.ts` (Drizzle push) → starts `next dev`.
2. `npm run build` → runs `scripts/db-setup.ts` → runs `scripts/migrate.ts` → runs `next build`.
3. `npm run start` → runs the production Next.js server.

Migrations are applied **before every dev session and every build**, ensuring the running code always matches committed migrations. The convention documented in `AGENTS.md` is that production deployments must work from committed migrations only.

### Database
- Schema is defined in TypeScript (`src/db/schema.ts`) and pushed to the live Neon Postgres instance via `drizzle-kit push`.
- Migration snapshots live under `drizzle/meta/`; individual SQL migrations live under `drizzle/`.
- `drizzle-kit studio` provides a local DB UI.

### Image pipeline (separate runtime)
- The heavy GPU inference (depth-map generation) is offloaded to a Modal serverless endpoint. The Next.js app calls it over HTTP using `CARD_IMAGE_MODAL_URL` and `CARD_IMAGE_MODAL_SECRET`.
- Local development of the pipeline uses `uv` to create an isolated Python 3.12 venv under `scripts/image-pipeline/.venv`; Depth Anything 3 is cloned lazily into `scripts/image-pipeline/.cache/depth-anything-3` because its `xformers` dependency cannot be pip-installed on macOS.
- The Modal endpoint is deployed with `modal deploy scripts/image-pipeline/modal/modal_app.py`; the printed URL is then copied into `CARD_IMAGE_MODAL_URL`.

### Environment & secrets
- `.env.local` holds local-only credentials (`DATABASE_URL`, `MODAL_TOKEN_ID`, `MODAL_TOKEN_SECRET`, `CARD_IMAGE_MODAL_URL`, `CARD_IMAGE_MODAL_SECRET`, `CLOUDFLARE_R2_*`).
- Vercel secrets include `BLOB_READ_WRITE_TOKEN` (marked Sensitive) for Vercel Blob storage and the same Modal endpoint credentials.
- R2 token scope is explicitly validated in docs: it must grant Object Read & Write; otherwise uploads fail with `403 AccessDenied` while public GET/ListObjects still succeed — a documented asymmetry used to diagnose bad tokens.

### Linting
- ESLint 9 via `eslint-config-next` is configured through `eslint.config.mjs`; invoked with `npm run lint`.

## Conventions and constraints

- **No Makefile / no Dockerfile**: the repository relies on npm scripts and platform-native tooling (`next`, `tsx`, `drizzle-kit`, `uv`, `modal`).
- **Migrations-first deployment**: per `AGENTS.md`, before finishing any DB-related task you must verify both `npm run dev` and production deployment work from committed migrations only — meaning new schema changes require a committed migration file.
- **Dev/build parity**: `dev` and `build` share the same pre-step sequence (`db-setup.ts` → `migrate.ts`), so local dev mirrors the production build process.
- **Remote images disabled**: `next.config.ts` sets `images.unoptimized: true`, deferring image optimization to the CDN/R2 layer rather than Next.js's built-in optimizer.
- **Allowed image hosts are explicit**: only `*.r2.cloudflarestorage.com`, `*.r2.dev`, and `lh3.googleusercontent.com` are permitted as remote image origins.
- **Python pipeline isolation**: the image pipeline never shares the Node dependencies; it requires its own `uv` venv created by `scripts/image-pipeline/setup.sh` and pins Python 3.12.
- **Modal secret alignment**: the Modal secret named `PROCESS_ENDPOINT_SECRET` must equal the value of `CARD_IMAGE_MODAL_SECRET` consumed by the Next.js app — enforced by documentation in `AGENTS.md`.
- **R2 token scoping rule**: the R2 token must have Object Read & Write; read-only tokens produce a specific failure mode (403 on presigned PUT while public URLs still return 200) that is called out as the signature of a mis-scoped token.