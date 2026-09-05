---
kind: build_system
name: Next.js + Drizzle Build Pipeline on Vercel
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - scripts/db-setup.ts
    - scripts/migrate.ts
    - scripts/build-apr-lists.ts
    - scripts/download-hand-subjects.ts
    - scripts/image-pipeline/pipeline.py
---

## Build System Overview

This is a Next.js 16 application deployed to Vercel. The build system is minimal and script-driven, centered around `package.json` scripts that orchestrate database migrations, data seeding, and the standard Next.js build pipeline.

## Key Files and Tools

- **`package.json`** — Defines all build/dev/seed commands via npm scripts; no Makefile or custom shell build scripts at the repo root.
- **`next.config.ts`** — Configures Next.js with Turbopack enabled (`turbopack.root`) and image optimization disabled (`images.unoptimized: true`) because images are served from Cloudflare R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) and Google user content (`lh3.googleusercontent.com`), which are whitelisted via `remotePatterns`.
- **`drizzle.config.ts`** — Drizzle Kit configuration pointing at `./src/db/schema.ts`, outputting migrations to `./drizzle/`, using PostgreSQL dialect and `DATABASE_URL` from `.env.local`.
- **`scripts/`** — Ad-hoc TypeScript/Python scripts invoked by npm scripts for DB setup, migration, data import, and image processing (e.g., `db-setup.ts`, `migrate.ts`, `build-apr-lists.ts`, `download-hand-subjects.ts`, `image-pipeline/pipeline.py`).
- **`.vercel/`** — Present but empty; deployment relies on Vercel's default Next.js detection rather than explicit `vercel.json` config.
- **`tsconfig.json`**, **`postcss.config.mjs`**, **`eslint.config.mjs`** — Standard tooling configs for TypeScript, Tailwind CSS v4, and ESLint v9.

## Build Flow

### Development
`npm run dev` executes in sequence:
1. `npm run db:setup` → runs `scripts/db-setup.ts` (likely seeds initial data).
2. `npx tsx scripts/migrate.ts` → applies pending Drizzle migrations against the database.
3. `next dev` → starts the Next.js development server with Turbopack.

### Production Build
`npm run build` executes in sequence:
1. `npx tsx scripts/db-setup.ts` — same seed step as dev.
2. `npx tsx scripts/migrate.ts` — applies migrations before building.
3. `next build` — produces the production bundle.

The `start` script simply runs `next start` to serve the built output.

### Database Migrations
Migrations live under `drizzle/` as numbered SQL files (`0000_round_shaman.sql` through `0005_smart_tigra.sql`) plus JSON snapshots in `drizzle/meta/`. Commands available:
- `npm run db:generate` — generates new migration SQL from schema changes.
- `npm run db:push` — pushes schema changes directly to the database (no migration file).
- `npm run db:studio` — opens Drizzle Studio for visual DB management.

## Conventions and Constraints

- **No Dockerfile or Makefile**: The project relies entirely on Node/npm scripts and Vercel's native Next.js builder. There is no containerization or cross-compilation step.
- **Turbopack enabled**: Both dev and build use Turbopack (`turbopack.root` set to `process.cwd()`), leveraging Next.js 16's default bundler.
- **Image optimization disabled**: Because images are hosted externally on Cloudflare R2 and Google, `images.unoptimized: true` is used; images are loaded via `<Image>` with allowed `remotePatterns` only.
- **Environment-driven**: Database connection uses `DATABASE_URL` from `.env.local`; Drizzle Kit reads this via `dotenv` at config load time.
- **Data preparation scripts**: Data loading (hand subjects, APR lists, music hand subjects) is decoupled into named npm scripts (`data:add-hand-subject-lists`, `data:apr-lists`, `data:hand-subjects`, `data:music-hand-subjects`, `data:import-local-lists`) so they can be run independently of the app lifecycle.
- **Vercel deployment**: No `vercel.json` is present; deployment is configured implicitly through Vercel's automatic Next.js project detection. The `.vercel/` directory exists but is empty, suggesting no custom build/directory settings.
- **Versioning**: Package version is `0.1.0` in `package.json`; no CI/release automation was found in the repository.