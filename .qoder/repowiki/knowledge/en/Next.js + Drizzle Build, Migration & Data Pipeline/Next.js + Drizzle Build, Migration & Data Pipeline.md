---
kind: build_system
name: Next.js + Drizzle Build, Migration & Data Pipeline
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - scripts/db-setup.ts
    - scripts/migrate.ts
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/pipeline.py
---

## Build System Overview

This is a Next.js 16 application with a Node/TypeScript build pipeline driven entirely by `package.json` scripts and Drizzle Kit for database migrations. There are no Makefiles, Dockerfiles, or CI configuration files in the repository — the build surface is npm scripts plus a small Python image-processing helper.

### Core Build Scripts (`package.json`)

- **`dev`** — runs `scripts/db-setup.ts`, then `scripts/migrate.ts`, then `next dev`. This bootstraps the Neon PostgreSQL database (via Drizzle) and applies JSON-file-to-DB migrations before starting the dev server.
- **`build`** — runs `scripts/db-setup.ts` and `scripts/migrate.ts` as pre-build steps, then `next build`. The production build depends on the DB being migrated first.
- **`start`** — runs `next start` to serve the compiled output.
- **`lint`** — runs ESLint via `eslint.config.mjs`.
- **Data scripts** — `data:add-hand-subject-lists`, `data:apr-lists`, `data:hand-subjects`, `data:import-local-lists`, `data:music-hand-subjects` invoke TypeScript scripts under `scripts/` using `npx tsx`.
- **DB scripts** — `db:push` (`drizzle-kit push`), `db:generate` (`drizzle-kit generate`), `db:setup` (`scripts/db-setup.ts`), `db:studio` (`drizzle-kit studio`).

### Next.js Configuration (`next.config.ts`)

- Turbopack is enabled with `root` set to `process.cwd()`.
- Image optimization is disabled (`images.unoptimized: true`) because images are served from Cloudflare R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) and Google user content (`lh3.googleusercontent.com`), which are whitelisted via `remotePatterns`.

### Database Migrations (Drizzle Kit)

- Schema lives at `src/db/schema.ts`; migrations are generated into `drizzle/` as numbered SQL files (`0000_round_shaman.sql` … `0006_kind_victor_mancha.sql`) with corresponding snapshots in `drizzle/meta/`.
- `drizzle.config.ts` reads `.env.local` for `DATABASE_URL`, targets a PostgreSQL dialect, and points at the schema and output directories.
- `scripts/db-setup.ts` connects to Neon via `@neondatabase/serverless`, runs `migrate(db, { migrationsFolder: './drizzle' })`, and is idempotent — it catches "already exists" errors and proceeds gracefully.
- `scripts/migrate.ts` performs a one-time data migration: it reads JSON files from a local `data/` directory (`users/*.json`, `lists/*.json`, `cards/*.json`, `list-reviews/*.json`) and upserts them into the DB using Drizzle ORM. It also creates a default user if missing.

### Python Image Processing Pipeline

- Located under `scripts/image-pipeline/`.
- `setup.sh` uses `uv` (Astral's Python toolchain) to create a venv at `scripts/.venv` with Python 3.12 and installs heavy ML dependencies (`torch`, `transformers`, `pillow`, `numpy`, `einops`, `kornia`, `timm`, etc.).
- Depth Anything 3 is not pip-installed; instead `pipeline.py` clones the repo lazily into `scripts/image-pipeline/.cache/depth-anything-3` on first run and shims its `xformers` dependency to work around a macOS build issue.
- The script requires Homebrew's `python@3.12` and exits immediately if `uv` is not installed.

### Versioning & Artifacts

- Application version is declared in `package.json` as `0.1.0` (private project).
- No containerization (no Dockerfile) and no CI/CD pipelines are present in the repository.
- Build artifacts are the standard Next.js `.next/` output produced by `next build`.
- Environment variables are loaded from `.env.local` via `dotenv` in both the DB setup and migration scripts.

### Conventions Observed

- All long-running or non-Node tasks are invoked through `npx tsx` scripts rather than inline commands.
- Database operations are split between Drizzle Kit migrations (schema changes) and ad-hoc `scripts/migrate.ts` (data seeding from JSON fixtures).
- The image pipeline is isolated in its own Python environment managed by `uv`, keeping heavy ML dependencies out of the Node build.
- Migrations and DB setup are designed to be safe to re-run (idempotent), allowing them to be called from every `dev` and `build` invocation.