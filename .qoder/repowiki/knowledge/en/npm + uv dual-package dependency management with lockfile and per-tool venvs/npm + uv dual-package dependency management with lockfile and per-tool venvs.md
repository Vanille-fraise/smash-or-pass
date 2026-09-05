---
kind: dependency_management
name: npm + uv dual-package dependency management with lockfile and per-tool venvs
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/pipeline.py
---

## What system/approach is used

The repository manages dependencies through two separate toolchains:

1. **Node.js / npm** for the Next.js application (the main project).
2. **uv + pip** for a Python-based image-processing pipeline under `scripts/image-pipeline/`.

There is no vendoring of third-party code into the repo — all packages are fetched from registries at install/build time.

## Key files and packages

- `package.json` — declares runtime `dependencies` (Next 16, React 19, framer-motion, drizzle-orm, firebase, three, recharts, dnd-kit, etc.) and `devDependencies` (TypeScript, ESLint, Tailwind CSS v4, PostCSS, type definitions). Scripts orchestrate DB setup (`db:setup`, `db:push`, `db:generate`, `db:studio`) and data ingestion tasks via `tsx`.
- `package-lock.json` — npm lockfile (lockfileVersion 3) pinning every transitive dependency to an exact version and SHA integrity hash; resolved against `https://registry.npmjs.org`.
- `scripts/image-pipeline/setup.sh` — bootstraps a local Python virtual environment using `uv venv --python 3.12` in `scripts/image-pipeline/.venv/` and installs a fixed set of packages via `uv pip install` (torch, torchvision, transformers, safetensors, pillow, numpy, einops, kornia, timm, omegaconf, pyyaml, imageio, trimesh, e3nn, addict, plyfile, matplotlib). The script enforces that `uv` is installed via Homebrew before proceeding.
- `scripts/image-pipeline/pipeline.py` — lazily clones the `ByteDance-Seed/Depth-Anything-3` repo into `.cache/depth-anything-3` on first run and shims its `xformers` dependency because it cannot build on macOS.

## Architecture and conventions

- **npm workspace**: The whole project is a single npm package (`name: smash-or-pass`, `private: true`). Dependencies are declared centrally in `package.json`; there are no sub-packages or workspaces.
- **Lockfile-first**: `package-lock.json` is committed alongside `package.json`, so CI and other developers resolve an identical dependency tree. All entries resolve to `https://registry.npmjs.org` — no private registry or `.npmrc` overrides were found.
- **No `node_modules` in source control**: The standard npm convention applies; the lockfile pins versions while `node_modules/` is excluded by default.
- **Python side uses per-tool venvs**: The image pipeline lives under `scripts/` and maintains its own isolated environment at `scripts/image-pipeline/.venv/`. There is no global `requirements.txt`, `Pipfile`, or `pyproject.toml`; dependencies are pinned inline in `setup.sh`'s `uv pip install` command. This keeps the Python surface small and explicit but means the list is duplicated in the shell script rather than a dedicated manifest file.
- **Lazy cloning of heavy Python deps**: Rather than installing `depth-anything-3` via pip (its `xformers` dep fails to build on macOS), the pipeline clones the upstream Git repo into a cache directory at runtime, then adjusts `sys.path` to import it. This is a manual vendoring strategy scoped to one problematic dependency.

## Conventions and constraints

- All Node dependencies use caret (`^`) ranges in `package.json`, allowing minor/patch updates within the major version; the lockfile then fixes the exact resolved version.
- Runtime vs. development dependencies are separated into `dependencies` and `devDependencies` in `package.json`.
- Database migrations are managed via `drizzle-kit` (`drizzle-orm` + `drizzle-kit`); migration SQL files live under `drizzle/` and are generated/pushed through npm scripts.
- The Python image pipeline requires `uv` (installed via Homebrew) and Python 3.12; the setup script exits immediately if `uv` is missing.
- No `.npmrc`, `pnpm-lock.yaml`, `yarn.lock`, `go.mod`, or `vendor/` directories exist — this is purely an npm + uv project.