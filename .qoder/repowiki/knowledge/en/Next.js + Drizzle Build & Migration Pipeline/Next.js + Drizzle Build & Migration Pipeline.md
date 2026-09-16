---
kind: build_system
name: Next.js + Drizzle Build & Migration Pipeline
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - scripts/db-setup.ts
    - scripts/migrate.ts
    - drizzle/_journal.json
    - drizzle/0000_round_shaman.sql
    - drizzle/0008_sweet_white_queen.sql
---

## Build System Overview

This project is a Next.js 16 application built and deployed as a Node.js serverless/standalone app. There is no Makefile, Dockerfile, or CI pipeline in the repository — build orchestration is entirely driven by npm scripts and the Next.js toolchain.

### Toolchain
- **Framework**: Next.js 16 (`next` 16.0.10) with Turbopack enabled via `next.config.ts` (`turbopack.root = PROJECT_ROOT`).
- **Language**: TypeScript (`tsconfig.json`, `@types/node ^20`, `typescript ^5`).
- **Linting**: ESLint 9 via `eslint.config.mjs` (no custom Makefile targets).
- **Styling**: Tailwind CSS v4 with PostCSS (`postcss.config.mjs`, `@tailwindcss/postcss ^4`).
- **Database ORM & migrations**: Drizzle ORM (`drizzle-orm ^0.45.1`) with PostgreSQL dialect; migrations are SQL files under `drizzle/` managed by `drizzle-kit ^0.31.8`.
- **Runtime dependencies**: Neon serverless driver (`@neondatabase/serverless`), Firebase/Firebase Admin for auth/storage, Three.js, Framer Motion, Recharts.

### Entry Points & Scripts (`package.json`)
- `npm run dev` → runs `scripts/db-setup.ts`, then `scripts/migrate.ts`, then `next dev`. This bootstraps the DB schema and seeds data before starting the dev server.
- `npm run build` → runs `scripts/db-setup.ts` and `scripts/migrate.ts` first, then `next build`. The production build depends on a successful DB migration.
- `npm run start` → `next start` to serve the built output.
- Data/tooling scripts exposed as `data:*` commands: `data:add-hand-subject-lists`, `data:apr-lists`, `data:backfill-card-images`, `data:backfill-foreground`, `data:hand-subjects`, `data:import-local-lists`, `data:music-hand-subjects` — all executed via `npx tsx scripts/*.ts`.
- DB commands: `db:push` (`drizzle-kit push`), `db:generate` (`drizzle-kit generate`), `db:setup` (`scripts/db-setup.ts`), `db:studio` (`drizzle-kit studio`).

### Database Migration Flow
- Schema source of truth: `src/db/schema.ts`.
- Migrations live as numbered SQL files in `drizzle/` (`0000_round_shaman.sql` … `0008_sweet_white_queen.sql`) plus snapshot metadata in `drizzle/meta/` and `_journal.json`.
- `drizzle.config.ts` points at `./src/db/schema.ts`, outputs to `./drizzle`, uses `postgresql` dialect, and reads `DATABASE_URL` from `.env.local`.
- `scripts/db-setup.ts` is idempotent: it calls `drizzle-orm/neon-http/migrator` against the `./drizzle` folder and tolerates "already exists" errors so it can safely run on every deploy.
- `scripts/migrate.ts` performs a one-time data migration from local JSON files under a `data/` directory (`users/`, `lists/`, `cards/`, `list-reviews/`) into the live database using upsert semantics (`onConflictDoUpdate` / `onConflictDoNothing`). It also creates a default user if missing.

### Build Configuration (`next.config.ts`)
- Images are served unoptimized (`images.unoptimized = true`) because images are hosted remotely on Cloudflare R2 and Googleusercontent, not processed by Next Image Optimization.
- Remote image patterns allow `*.r2.cloudflarestorage.com`, `*.r2.dev`, and `lh3.googleusercontent.com`.
- No custom webpack config; Turbopack is used for both dev and build.

### Deployment Target
- No `Dockerfile`, `docker-compose.yml`, GitHub Actions, Vercel config, or other CI/CD artifacts were found. The presence of `@vercel/analytics` and the Next.js deployment model strongly imply Vercel-style deployment, but no explicit configuration file was committed.
- Environment variables expected at runtime include `DATABASE_URL` (loaded via `dotenv` in scripts) and likely Firebase credentials (used by `firebase-admin`).

### Conventions Observed
- All long-running or one-off tasks are written as standalone TypeScript scripts under `scripts/` and invoked through npm scripts rather than Make targets.
- Database changes follow a versioned migration workflow: edit `src/db/schema.ts`, run `npm run db:generate` to produce a new SQL migration file under `drizzle/`, then apply via `npm run db:push` or the automated `db-setup` step during build.
- Data seeding/backfill is decoupled from schema migrations: `migrate.ts` handles legacy JSON-to-DB imports, while `db-setup.ts` handles schema-only changes.
- The build is intentionally simple: no bundler customization beyond Turbopack root and remote image allowlisting.