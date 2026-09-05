---
kind: build_system
name: Next.js + Drizzle Build & Data Pipeline (npm scripts, Turbopack, Vercel)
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
    - drizzle/_journal.json
    - eslint.config.mjs
    - postcss.config.mjs
---

## What system/approach is used

The project is a **Next.js 16** application built and run via **npm scripts** defined in `package.json`. There are no Makefiles, Dockerfiles, or CI pipeline definitions in the repository. The build stack centers on:
- **Next.js** (`next build` / `next dev` / `next start`) with **Turbopack** enabled via `next.config.ts`.
- **TypeScript** compiled by Next's own TypeScript integration; `tsconfig.json` lives at the repo root.
- **ESLint** (`eslint.config.mjs`, `@types/eslint__eslint`) for linting, invoked via `npm run lint`.
- **Drizzle ORM** (`drizzle-kit`) for schema migrations, with SQL migration files under `drizzle/`.
- A separate **Python image-processing pipeline** under `scripts/image-pipeline/`, bootstrapped with `uv` (Astral) and a local virtual environment.
- Deployment target is **Vercel**, evidenced by the `.vercel/` directory and the Next.js framework choice; no custom Dockerfile or containerization exists.

## Key files and packages

- `package.json` — defines all entry points: `dev`, `build`, `start`, `lint`, data-prep scripts (`data:*`), and database commands (`db:*`).
- `next.config.ts` — enables Turbopack (`turbopack.root = PROJECT_ROOT`) and configures Next.js image optimization to be disabled (`images.unoptimized: true`) while whitelisting remote image hosts from Cloudflare R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) and Google user content.
- `drizzle.config.ts` — reads `DATABASE_URL` from `.env.local`, points schema to `./src/db/schema.ts`, and outputs migrations to `./drizzle` using the `postgresql` dialect.
- `drizzle/*.sql` — versioned migration files (0000 through 0007) plus `_journal.json` tracking migration state.
- `scripts/*.ts` — ad-hoc Node/TS scripts invoked directly via `tsx` (e.g., `migrate.ts`, `db-setup.ts`, `add-hand-subject-lists.ts`, `download-hand-subjects.ts`, `backfill-card-images.ts`, `repair-r2-urls.ts`, etc.). These are not bundled; they execute as standalone TS scripts.
- `scripts/image-pipeline/setup.sh` — bootstraps a Python 3.12 virtual environment managed by `uv`, installs PyTorch/TensorFlow-family ML dependencies, and lazily clones Depth Anything 3 into `.cache/depth-anything-3` on first run.
- `postcss.config.mjs` and `tailwindcss` v4 (`@tailwindcss/postcss`) — CSS build configuration.
- `eslint.config.mjs` — ESLint flat config consumed by `npm run lint`.

## Architecture and conventions

### Development workflow
`npm run dev` chains three steps before launching the dev server: `npm run db:setup` → `npx tsx scripts/migrate.ts` → `next dev`. This ensures the database schema is pushed and any pending migrations are applied automatically on each dev start.

### Production build
`npm run build` mirrors the dev chain but ends with `next build`: `db:setup` → `migrate.ts` → `next build`. Migrations run at build time rather than at runtime, so the deployed artifact assumes the database is already migrated.

### Database lifecycle
- Schema source of truth: `src/db/schema.ts`.
- Migration generation: `npm run db:generate` runs `drizzle-kit generate` against the live DB and writes new SQL files into `drizzle/`.
- Migration push: `npm run db:push` runs `drizzle-kit push`.
- Interactive DB browser: `npm run db:studio` opens Drizzle Studio.
- Migration execution during app lifecycle: `scripts/migrate.ts` is invoked explicitly by both `dev` and `build` scripts.

### Image pipeline (separate toolchain)
The parallax image processing toolchain is isolated from the Node build:
- Managed by `uv` (not pip/pipenv); requires Homebrew-installed `python@3.12`.
- Installs heavy ML deps (`torch`, `transformers`, `kornia`, `timm`, etc.) into `scripts/image-pipeline/.venv`.
- Clones `ByteDance-Seed/Depth-Anything-3` lazily into `scripts/image-pipeline/.cache/depth-anything-3` on first run because its `xformers` dependency cannot build on macOS.
- Entry point: `scripts/image-pipeline/pipeline.py <list-slug> [<list-slug> ...]`.

### Configuration loading
- Drizzle reads `DATABASE_URL` from `.env.local` via `dotenv` in `drizzle.config.ts`.
- Next.js image host allowlist is hardcoded in `next.config.ts`; secrets are expected to come from environment variables consumed by the running Next.js process.

## Conventions and constraints

- **No containerization**: No `Dockerfile` or `docker-compose.yml` exists; deployment is assumed to be Vercel-hosted Next.js.
- **Migrations are code-first**: New DB changes require generating a Drizzle migration (`npm run db:generate`) and committing the resulting SQL file under `drizzle/`.
- **Scripts are executed via `tsx`**: All Node-based utility scripts use `npx tsx scripts/<name>.ts` rather than being transpiled ahead of time, keeping the build step minimal.
- **Image optimization is disabled**: `images.unoptimized: true` means Next.js will not transform images at build time; images are served as-is from R2/Google sources.
- **Turbopack is enabled for builds**: `turbopack.root` is set in `next.config.ts`, so `next build` uses Turbopack instead of Webpack.
- **Dev/build parity for DB setup**: Both `dev` and `build` scripts pre-run `db:setup` and `migrate.ts`, enforcing that the database schema must be current before the app starts.
- **Python toolchain pinned to uv + Python 3.12**: `scripts/image-pipeline/setup.sh` exits if `uv` is missing and creates a venv with `--python 3.12`, making this a hard requirement for anyone running the image pipeline locally.