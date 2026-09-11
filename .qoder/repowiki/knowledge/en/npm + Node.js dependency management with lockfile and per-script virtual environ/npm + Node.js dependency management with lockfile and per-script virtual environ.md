---
kind: dependency_management
name: npm + Node.js dependency management with lockfile and per-script virtual environments
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - scripts/.venv/
    - scripts/image-pipeline/setup.sh
    - drizzle.config.ts
---

## System / Approach

The repository uses **npm** as the sole package manager for the JavaScript/TypeScript codebase (Next.js 16, React 19, Three.js, Drizzle ORM, Firebase, etc.). Dependencies are declared in `package.json` under `dependencies` and `devDependencies`, and a committed `package-lock.json` (lockfileVersion 3) pins every transitive resolution to an exact tarball URL and SHA integrity hash from the public npm registry (`https://registry.npmjs.org/...`). There is no vendored `node_modules/` directory — dependencies are installed on demand via `npm ci` / `npm install` at build time.

For Python tooling used only by scripts under `scripts/image-pipeline/`, the project creates a local virtual environment in `scripts/.venv/` (currently empty in this snapshot). The pipeline's `setup.sh` script provisions that venv; there is no `requirements.txt`, `pyproject.toml`, or `Pipfile` checked into the repo — Python packages are expected to be installed into the per-script venv at runtime rather than pinned in a shared manifest.

## Key Files

- `package.json` — single source of truth for all JS/TS dependencies, dev dependencies, and npm scripts (`dev`, `build`, `db:*`, `data:*`).
- `package-lock.json` — deterministic lockfile that records every resolved package version, integrity hash, and registry URL; checked into version control so installs are reproducible across machines.
- `scripts/.venv/` — placeholder for per-script Python virtual environments; currently empty, indicating Python deps are installed ad hoc inside the venv.
- `scripts/image-pipeline/setup.sh` — bootstraps the isolated Python environment for image-processing scripts.
- `drizzle.config.ts` — Drizzle ORM config; database migrations live under `drizzle/` and are managed via `drizzle-kit` (declared as a devDependency), not as a separate lockfile.

## Architecture & Conventions

- **Single workspace**: All application code lives under `src/`; there are no nested `package.json` files, monorepo workspaces, or lerna/pnpm-style overrides. One `package.json` governs the entire repo.
- **Caret ranges for major-version flexibility**: Most production dependencies use caret ranges (e.g. `"three": "^0.185.1"`, `"next": "16.0.10"`) allowing minor/patch updates while keeping the lockfile stable until explicitly bumped.
- **Exact versions for framework peers**: `next`, `react`, `react-dom`, and `eslint-config-next` are pinned to exact versions to avoid peer-dependency mismatches between Next.js and React.
- **Dev-only tooling split**: Linting (`eslint`), type definitions (`@types/*`), Tailwind (`tailwindcss`, `@tailwindcss/postcss`), and the Drizzle CLI (`drizzle-kit`) are kept under `devDependencies` so they are not shipped to production.
- **Scripts encapsulate setup**: `npm run dev` and `npm run build` preface the Next.js command with `npx tsx scripts/db-setup.ts` and `npx tsx scripts/migrate.ts`, ensuring the database schema is up-to-date before the app starts. Data-maintenance tasks are exposed as dedicated `data:*` scripts.
- **No private registry or proxy**: The lockfile resolves exclusively against the default `https://registry.npmjs.org/`; there is no `.npmrc`, `NPM_TOKEN`, or scoped registry configured in the repo.
- **Python isolation per script**: Python utilities are intentionally isolated from the Node dependency tree via `scripts/.venv/`. This avoids polluting the Node lockfile with Python packages and keeps the two ecosystems independent.

## Constraints & Rules Observed

- The lockfile is committed: `package-lock.json` is present at the repo root and must stay in sync with `package.json` changes — it is the authoritative source of installed versions.
- No `node_modules/` is tracked: the directory is absent from version control, so builds rely on `npm ci` / `npm install` to regenerate it from the lockfile.
- No Go, Ruby, Cargo, or other language manifests exist anywhere in the repo (no `go.mod`, `Gemfile`, `Cargo.toml`, `composer.json`, etc.), so npm is the only declared package manager.
- Python dependencies are not centrally versioned in this snapshot; they are expected to be installed into the per-script venv created by `scripts/image-pipeline/setup.sh`.
- Database schema evolution is handled through Drizzle migrations under `drizzle/` (SQL files plus `drizzle/meta/_journal.json`), driven by `drizzle-kit generate` / `push` — treated as code, not as a runtime dependency concern.