---
kind: dependency_management
name: npm-based dependency management with lockfile and Drizzle migrations
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - drizzle.config.ts
    - next.config.ts
---

## System / Approach

This project is a Next.js (React) application that manages its third-party dependencies exclusively through **npm**:
- `package.json` declares runtime (`dependencies`) and development (`devDependencies`) packages.
- `package-lock.json` (lockfileVersion 3) pins every transitive dependency to an exact version, hash, and integrity digest — the single source of truth for reproducible installs.
- No vendoring directory (no `node_modules/` in the repo), no private npm registry configuration, no `.npmrc`, no `yarn.lock`, no `pnpm-lock.yaml`, and no Go modules. The only other package manager present is Python (a local `.venv/` under `scripts/` used by a few data scripts); it is not managed centrally.

## Key Files

- `package.json` — declares all runtime and dev dependencies (Next.js 16, React 19, Framer Motion, Three.js, Firebase, Drizzle ORM, Tailwind v4, ESLint v9, TypeScript v5, etc.) and npm scripts for build, dev, lint, and database operations.
- `package-lock.json` — full lockfile; every dependency resolves from `https://registry.npmjs.org/...` with `resolved` URLs and `integrity` hashes.
- `drizzle.config.ts` — configures Drizzle Kit against a PostgreSQL database via `DATABASE_URL` loaded from `.env.local`; migrations live under `drizzle/*.sql` with snapshots under `drizzle/meta/`.
- `next.config.ts` — Next.js config enabling Turbopack and whitelisting remote image hosts (Cloudflare R2, Google user content).
- `scripts/` — contains Node/TypeScript and Python utility scripts invoked via `npm run data:*` or `npx tsx ...`; the Python scripts use a local virtual environment but are not part of the main app dependency graph.

## Architecture & Conventions

- **Single manifest**: All dependencies are declared in one place (`package.json`). There are no workspaces, monorepo tooling, or sub-package manifests.
- **Caret ranges for major upgrades**: Most dependencies use `^` ranges (e.g. `"framer-motion": "^12.23.26"`, `"three": "^0.185.1"`, `"@google/genai": "^0.10.0"`), allowing minor/patch updates while locking majors. A few core packages are pinned exactly (e.g. `"next": "16.0.10"`, `"react": "19.2.0"`, `"react-dom": "19.2.0"`).
- **Lockfile-enforced determinism**: Because `package-lock.json` is committed, every install produces the same tree regardless of the resolver's latest view of the registry.
- **No vendoring**: Dependencies are installed into `node_modules/` at install time and are gitignored; nothing is checked in as vendored source.
- **Database schema as code**: Drizzle ORM uses `drizzle-kit generate` to produce SQL migration files under `drizzle/` and snapshot metadata under `drizzle/meta/`. Migrations are applied via `npm run db:push` / `db:generate` / `db:studio` scripts rather than a separate migration runner.
- **Environment-driven config**: Database credentials and secrets are read from `.env.local` via `dotenv` inside `drizzle.config.ts` and other scripts; no registry or auth tokens are baked into the manifest.

## Conventions & Constraints

- **Dependency declarations live only in `package.json`** — there are no alternative manifests (no `go.mod`, `Cargo.toml`, `requirements.txt` for the app itself).
- **Transitive versions are frozen by the lockfile** — changes to `package.json` should be followed by committing the updated `package-lock.json`.
- **Private registries are not configured** — all `resolved` URLs in the lockfile point to `registry.npmjs.org`; no `.npmrc` or `NPM_CONFIG_*` variables were found.
- **Yarn/Pnpm are ignored**: `.gitignore` lists yarn/pnpm artifacts (`.yarn/*`, `yarn-debug.log*`, `.pnpm-debug.log*`), indicating those managers are not the supported workflow even though the README mentions them as alternatives.
- **Scripts encapsulate non-app tooling**: Data ingestion, image processing, and DB setup are exposed as `npm run data:*` commands using `npx tsx` to execute TypeScript scripts directly, keeping the dependency boundary between the app and its tooling clear.