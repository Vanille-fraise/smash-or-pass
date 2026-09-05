---
kind: build_system
name: Next.js Monorepo Build & Deployment Pipeline
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - next.config.ts
    - drizzle.config.ts
    - scripts/db-setup.ts
    - scripts/migrate.ts
    - AGENTS.md
---

This project uses a Next.js 16 application with TypeScript, Drizzle ORM for database migrations, and npm scripts as the primary build orchestration. There is no Dockerfile, Makefile, or CI/CD pipeline configuration in the repository — deployment targets Vercel directly via `next build`.

**Build system**: The project relies on npm scripts defined in `package.json` to orchestrate development, building, and data operations:
- `npm run dev`: runs database setup (`scripts/db-setup.ts`), applies migrations (`scripts/migrate.ts`), then starts the Next.js dev server
- `npm run build`: executes the same database preparation steps before running `next build`
- `npm start`: serves the built Next.js application
- Data scripts: `data:add-hand-subject-lists`, `data:apr-lists`, `data:hand-subjects`, `data:import-local-lists`, `data:music-hand-subjects` for various data processing tasks
- Database tools: `db:push` (drizzle-kit push), `db:generate` (drizzle-kit generate), `db:setup`, `db:studio`

**Database migration system**: Uses Drizzle ORM with versioned SQL migrations stored in the `drizzle/` directory. The `drizzle.config.ts` configures PostgreSQL dialect with credentials from `.env.local`. Two separate migration approaches exist:
- `scripts/db-setup.ts`: Uses `drizzle-orm/neon-http/migrator` to apply committed migrations idempotently during deployment
- `scripts/migrate.ts`: A custom migration script that imports JSON files from a local `data/` directory structure (users, lists, cards, reviews) and upserts them into the database

**Build configuration**: `next.config.ts` enables Turbopack for faster builds, disables image optimization (`unoptimized: true`), and whitelists Cloudflare R2 and Google storage domains for remote images.

**Deployment target**: The README explicitly mentions Vercel as the deployment platform, with environment variables like `BLOB_READ_WRITE_TOKEN` configured as Sensitive in Vercel's dashboard.

**Constraints**: The `AGENTS.md` file enforces that development must use committed migrations only (never `drizzle-kit push`), requiring generated migration files in `drizzle/` and `drizzle/meta/` to be committed alongside schema changes.