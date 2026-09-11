---
kind: dependency_management
name: Node/npm + Drizzle Kit + uv-managed Python for Image Pipeline
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - drizzle.config.ts
    - drizzle/meta/_journal.json
    - drizzle/0000_round_shaman.sql
    - drizzle/0007_breezy_bedlam.sql
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/pipeline.py
---

## What system/approach is used

The repository manages dependencies across two distinct runtime ecosystems:

1. **Node.js (Next.js application)** — Dependencies are declared in `package.json` and locked via `package-lock.json` (lockfileVersion 3). The project uses the standard npm ecosystem with no custom registry or vendoring; all packages resolve from the public npm registry.
2. **Python (image-processing pipeline under `scripts/image-pipeline/`)** — Managed with [uv](https://docs.astral.sh/uv/), a fast Python package manager and resolver. A shell script (`setup.sh`) creates an isolated venv at `scripts/.venv` using Python 3.12 and installs a fixed set of packages via `uv pip install`. There is no `requirements.txt`, `Pipfile`, or `pyproject.toml`; dependency versions are pinned inline in the setup script.

Database schema migrations are managed by **Drizzle Kit** (`drizzle-orm` + `drizzle-kit`), which generates SQL migration files under `drizzle/` from the TypeScript schema in `src/db/schema.ts`.

## Key files and packages

- `package.json` — Declares all Node.js runtime and dev dependencies (Next.js 16, React 19, Firebase, Drizzle ORM, Tailwind CSS v4, Framer Motion, Three.js, etc.) and defines scripts that orchestrate DB setup/migration before build/dev.
- `package-lock.json` — Locks exact transitive dependency trees for reproducible Node builds.
- `drizzle.config.ts` — Configures Drizzle Kit to read `DATABASE_URL` from `.env.local`, points at `./src/db/schema.ts`, and outputs generated migrations into `./drizzle/`.
- `drizzle/0000_*.sql … 0007_*.sql` — Versioned SQL migration files produced by Drizzle Kit, representing the canonical PostgreSQL schema evolution.
- `scripts/image-pipeline/setup.sh` — Creates a `uv`-managed venv at `scripts/.venv` and pins the Python dependency list (torch, torchvision, transformers, safetensors, pillow, numpy, einops, kornia, timm, omegaconf, pyyaml, imageio, trimesh, e3nn, addict, plyfile, matplotlib) directly in the script.
- `scripts/image-pipeline/pipeline.py` — Consumes the venv; lazily clones `ByteDance-Seed/Depth-Anything-3` into `scripts/image-pipeline/.cache/depth-anything-3/src` on first run because its `xformers` dependency cannot be built on macOS.

## Architecture and conventions

- **Single lockfile per ecosystem**: Node deps are fully locked via `package-lock.json`; Python deps are "locked" by hard-coding versions in `setup.sh` rather than a separate lockfile.
- **Migration-driven schema**: Database changes go through Drizzle Kit — developers edit `src/db/schema.ts`, then run `npm run db:generate` to produce new SQL migrations under `drizzle/`, and `npm run db:push` to apply them. Migrations are committed as versioned SQL files.
- **Build-time DB bootstrap**: The `dev` and `build` npm scripts automatically invoke `scripts/db-setup.ts` and `scripts/migrate.ts` before starting Next.js, ensuring the database schema is current.
- **Isolated Python environment**: The image pipeline does not share the global Python interpreter; it requires `uv` and runs against `scripts/.venv/bin/python`. The setup script enforces Python 3.12 explicitly.
- **No vendoring of Node modules**: All Node packages are resolved from npm at install time; there is no `node_modules/` committed to the repo.
- **Private/internal data lives outside dependency management**: Large datasets (e.g., `local-work/apr-lists/`, `local-work/blob-backup-2026-06-21/`) are stored as raw files/directories and imported via scripts, not packaged as npm/Python packages.

## Conventions and constraints

- **Node dependencies use caret ranges** (`^x.y.z`) in `package.json`, allowing minor/patch updates while keeping major versions stable; exact versions are enforced by `package-lock.json`.
- **Dev vs runtime separation**: Runtime dependencies (Next.js, React, Firebase, Drizzle ORM, etc.) live under `dependencies`; tooling (TypeScript, ESLint, Tailwind, type definitions) lives under `devDependencies`.
- **Environment variables drive external services**: `drizzle.config.ts` reads `DATABASE_URL` from `.env.local`; other secrets (Firebase, R2, Google GenAI) are expected to be provided via environment configuration consumed by the app/scripts at runtime.
- **Python pipeline requires `uv`**: `setup.sh` exits immediately if `uv` is not installed, directing users to install it via Homebrew (`brew install uv`).
- **Depth Anything 3 is intentionally not pip-installed**: The setup script comments explain that its `xformers` dependency cannot build on macOS; instead, `pipeline.py` clones the source repo lazily and shims `xformers` at runtime.
- **Migrations are immutable once committed**: Each SQL file under `drizzle/` is named with a numeric prefix (`0000_…`, `0001_…`, …) and accompanied by snapshot JSON under `drizzle/meta/`, following Drizzle Kit's convention for versioned, replayable migrations.