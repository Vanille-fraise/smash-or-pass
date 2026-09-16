---
kind: build_system
name: Next.js + Drizzle Build & Data Pipeline (Vercel, Turbopack, Drizzle Kit)
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - scripts/db-setup.ts
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/pipeline.py
    - scripts/image-pipeline/local_runner.py
    - scripts/image-pipeline/modal/modal_app.py
    - eslint.config.mjs
    - postcss.config.mjs
    - tsconfig.json
---

## What system/approach is used

The project is a **Next.js 16** application built and deployed via the standard npm script surface. There are no Makefiles, Dockerfiles, or CI YAML files in the repository; build orchestration lives entirely in `package.json` scripts and a small set of Node/TypeScript scripts under `scripts/`. The runtime target is **Vercel** (a `.vercel/` directory exists), and the build uses Next.js's built-in bundler with **Turbopack** enabled (`next.config.ts`). Database schema migrations are managed by **Drizzle Kit** against a PostgreSQL-compatible database (Neon serverless). An auxiliary Python-based image-processing pipeline lives under `scripts/image-pipeline/` and is isolated from the Node build.

## Key files and packages

- `package.json` — defines all entry points: `dev`, `build`, `start`, `lint`, plus data/db scripts (`db:push`, `db:generate`, `db:setup`, `db:studio`) and many `data:*` tasks for list/image backfills.
- `next.config.ts` — enables Turbopack (`turbopack.root`), disables Next.js image optimization (`images.unoptimized: true`), and whitelists Cloudflare R2 and Googleusercontent remote image hosts.
- `drizzle.config.ts` — declares Drizzle schema location (`./src/db/schema.ts`), migration output dir (`./drizzle`), dialect (`postgresql`), and reads `DATABASE_URL` from `.env.local`.
- `scripts/db-setup.ts` — idempotent migration runner that executes `drizzle-orm/neon-http/migrator` against the `./drizzle` folder; gracefully tolerates "already exists" errors so it can be re-run on every deploy.
- `scripts/*.ts` — ad-hoc data preparation scripts invoked via `npm run data:*` (e.g. `add-hand-subject-lists`, `backfill-card-images`, `import-local-lists-to-db`, `migrate`, `repair-r2-urls`).
- `scripts/image-pipeline/setup.sh` — creates a local Python 3.12 virtual environment via `uv`, installs PyTorch/Transformers/Pillow/etc., and verifies imports; the pipeline itself (`pipeline.py`, `local_runner.py`, `modal/modal_app.py`) is separate from the Node build.
- `eslint.config.mjs` / `postcss.config.mjs` / `tsconfig.json` — tooling configuration consumed by `next dev` / `next build` / `eslint`.

## Architecture and conventions

### Build flow
- `npm run dev` chains `db:setup` → `scripts/migrate.ts` → `next dev`. Development always ensures the DB schema is up to date before starting the dev server.
- `npm run build` chains `scripts/db-setup.ts` → `scripts/migrate.ts` → `next build`. Production builds also apply migrations before bundling.
- `npm start` runs `next start` for production serving.

### Database lifecycle
- Schema is defined in code (`src/db/schema.ts`) and migrated via Drizzle Kit. Migrations are stored as SQL files under `drizzle/` (numbered `0000_…` through `0008_…`).
- `drizzle-kit push` pushes schema changes directly; `drizzle-kit generate` regenerates migration files; `drizzle-kit studio` opens a GUI.
- `scripts/db-setup.ts` is the deployment-time migration executor and is designed to be **idempotent** — it catches "already exists" errors and continues, making it safe to invoke on every deploy.

### Image assets
- All images are served unoptimized (`images.unoptimized: true`); images are hosted remotely on Cloudflare R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) and Googleusercontent, which are explicitly whitelisted in `next.config.ts`.
- A separate Python pipeline under `scripts/image-pipeline/` handles heavy image processing (monocular depth inference via Depth Anything 3 / egeorcun/lucida) using a self-contained uv-managed venv at `scripts/image-pipeline/.venv`. It requires Python 3.12 and `uv`; the setup script enforces this via `set -euo pipefail` and explicit dependency installation.

### Tooling conventions
- Linting is done via ESLint (`npm run lint`) configured through `eslint.config.mjs` and the `eslint-config-next` preset.
- Styling uses Tailwind CSS v4 driven by PostCSS (`postcss.config.mjs`).
- TypeScript compilation is handled by Next/TSC via `tsconfig.json`; a `tsconfig.tsbuildinfo` file is generated alongside the repo root.

## Conventions and constraints

- **No Makefile/Dockerfile/CI**: there is no Makefile, Dockerfile, GitHub Actions workflow, or Drone config in the repository. Build and deployment are expected to be driven by `npm` scripts and Vercel's native Next.js integration.
- **Migrations must run before the app starts**: both `dev` and `build` scripts invoke a migration step first, enforcing that the database schema is current before any code runs.
- **Database URL required at build time**: `scripts/db-setup.ts` reads `DATABASE_URL` from `.env.local` and exits with code 1 if it is missing, so deployments must provide this env var.
- **Idempotent migrations**: `db-setup.ts` treats "already exists" errors as success, allowing repeated execution without side effects.
- **Python pipeline isolation**: the image-processing pipeline is intentionally decoupled from the Node build — it uses its own `uv` venv under `scripts/image-pipeline/.venv`, requires Python 3.12, and is invoked separately via `bash scripts/image-pipeline/setup.sh` followed by `python scripts/image-pipeline/pipeline.py <list-slug>`.
- **Remote image allowlist**: only the two Cloudflare R2 host patterns and `lh3.googleusercontent.com` are permitted for Next.js image handling; other remote origins will be rejected by the build.
- **Versioning**: the package version is declared as `0.1.0` in `package.json`; no automated release/version bumping script was found.