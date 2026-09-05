---
kind: dependency_management
name: Node.js (npm) + Python (uv) Dual Dependency Management
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - drizzle.config.ts
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/pipeline.py
    - .gitignore
---

## System / Approach

This repository uses two separate dependency-management systems for its two runtime ecosystems:

1. **Node.js / TypeScript (Next.js app)** — managed with **npm** via a `package.json` manifest and a committed `package-lock.json` lockfile. All dependencies are declared as caret (`^`) ranges in `dependencies` and `devDependencies`, and the lockfile pins every transitive resolution to an exact tarball URL under `https://registry.npmjs.org/...`. There is no vendored `node_modules` directory; dependencies are installed at build time by the npm toolchain.
2. **Python image-processing pipeline** — managed with **uv** (Astral's fast Python package manager). The script `scripts/image-pipeline/setup.sh` creates a local virtualenv at `scripts/image-pipeline/.venv` using Python 3.12 and installs a fixed set of packages via `uv pip install`. Dependencies are pinned inline in the shell script rather than in a `requirements.txt` or `pyproject.toml`. A third-party repo (`ByteDance-Seed/Depth-Anything-3`) is cloned lazily into `scripts/image-pipeline/.cache/depth-anything-3/src` on first run because its `xformers` dependency cannot be built on macOS.

There is no Go, Ruby, Cargo, or other language-specific lockfile present.

## Key Files

- `package.json` — single source of truth for all Node/TS dependencies, dev dependencies, and npm scripts (including data/import helpers that invoke `tsx` against files in `scripts/`).
- `package-lock.json` — committed lockfile that records exact versions and resolved URLs for every dependency tree node.
- `drizzle.config.ts` — configuration for `drizzle-kit`, which generates SQL migrations under `drizzle/` from the Drizzle ORM schema.
- `scripts/image-pipeline/setup.sh` — bootstraps the Python environment and pins the exact list of pip-installed packages.
- `scripts/image-pipeline/pipeline.py` — consumes the uv-managed Python deps and lazily clones the Depth Anything 3 source.
- `.gitignore` — ignores `.next/`, `node_modules/`, `.yarn/*`, `.pnpm-debug.log*`, and `yarn-*` logs, indicating npm is the intended tool (yarn/pnpm entries are legacy noise).

## Architecture & Conventions

- **Versioning style**: All JS/TS dependencies use caret ranges (`^x.y.z`), allowing minor/patch updates automatically while blocking major bumps. This is consistent across both `dependencies` and `devDependencies`.
- **Lockfile-first**: `package-lock.json` is committed alongside `package.json`, so CI and collaborators get deterministic installs without needing a registry mirror.
- **No private npm registry**: All `resolved` URLs in the lockfile point at `https://registry.npmjs.org/...`; there is no `.npmrc`, `NPM_TOKEN`, or scoped private registry configured anywhere in the repo.
- **No vendoring**: `node_modules` is ignored; the project relies on the npm resolver at install/build time.
- **Drizzle ORM workflow**: Database schema changes flow through `drizzle-kit generate` → new SQL migration files under `drizzle/<number>_<name>.sql`, with snapshots tracked in `drizzle/meta/`. The `db:push` / `db:generate` / `db:studio` npm scripts drive this workflow.
- **Data/import scripts**: Most non-UI logic lives in `scripts/*.ts` and is executed via `npx tsx ...` from npm scripts (e.g., `data:add-hand-subject-lists`, `data:apr-lists`, `data:hand-subjects`, `db:setup`, `migrate`). These scripts depend on the same `package.json` dependencies (e.g., `dotenv`, `drizzle-orm`, `firebase-admin`, `cheerio`).
- **Python side-effect cloning**: The image pipeline intentionally avoids installing `depth_anything_3` via pip because of a build issue with `xformers` on macOS; instead it clones the upstream repo into a cache directory and shims the import. This is a manual workaround rather than a formal dependency declaration.

## Conventions & Constraints

- **Use npm, not yarn/pnpm**: Despite legacy `.gitignore` entries for yarn and pnpm artifacts, the active toolchain is npm (evidenced by `package-lock.json`, the absence of `yarn.lock`/`pnpm-lock.yaml`, and README instructions referencing `npm run ...`).
- **Pin via lockfile, not version caps**: Upgrade dependencies by running `npm update` (or equivalent) and committing the updated `package-lock.json`; do not manually edit the lockfile.
- **Keep `package.json` as the single manifest**: All Node/TS dependencies must be added to `package.json` under the correct `dependencies` or `devDependencies` section; there is no per-directory `package.json`.
- **Python deps live in the setup script**: New Python packages for the image pipeline should be added to the `uv pip install` command in `scripts/image-pipeline/setup.sh`; there is no `requirements.txt` or `pyproject.toml`.
- **Database migrations are generated, never hand-edited**: Use `drizzle-kit generate` to produce new SQL files under `drizzle/`; do not write migration SQL directly.
- **No private registries or auth tokens are checked in**: Secrets (database credentials, API keys) are expected to be provided via environment variables consumed by `dotenv` at runtime; nothing in the repo configures a private npm registry.