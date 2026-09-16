---
kind: dependency_management
name: Node.js (npm) + Python (uv venv) Dual Dependency Management
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - scripts/image-pipeline/setup.sh
    - scripts/image-pipeline/pipeline.py
    - drizzle.config.ts
---

This repository uses two separate dependency management systems for its JavaScript/TypeScript application and its Python image-processing scripts.

### Node.js / TypeScript app
- **Package manager**: npm, declared in `package.json` at the repository root.
- **Lockfile**: `package-lock.json` (lockfileVersion 3) is committed alongside `package.json`, pinning every transitive dependency with resolved URLs and integrity hashes from the public npm registry (`https://registry.npmjs.org/...`).
- **Versioning style**: Production dependencies use caret ranges (e.g. `next: "16.0.10"`, `react: "19.2.0"`, `three: ^0.185.1`, `framer-motion: ^12.23.26`) while a few core packages are pinned exactly (`next: 16.0.10`, `react: 19.2.0`, `react-dom: 19.2.0`). Dev dependencies similarly use caret ranges or major-only pins (e.g. `@types/react: ^19`, `typescript: ^5`, `eslint: ^9`).
- **No vendoring**: There is no `node_modules/` directory committed; dependencies are installed on demand via `npm install` (or `npx tsx ...` scripts that invoke tools directly).
- **Private registries / auth**: No `.npmrc`, `publishConfig`, or private registry configuration is present — all packages resolve against the default public npm registry.
- **Scripts as entry points**: `package.json` scripts orchestrate dependency usage rather than importing them directly from source (e.g. `db:setup`, `db:generate`, `db:push`, `data:*`, `build`, `dev`, `lint`).

### Python image-pipeline tooling
- **Isolated environment**: The Python code lives under `scripts/image-pipeline/` and is managed by **uv** (Astral's Python package manager), not pip alone. `scripts/image-pipeline/setup.sh` requires `uv` to be installed via Homebrew (`brew install uv`) and creates a local virtualenv at `scripts/image-pipeline/.venv` using Python 3.12.
- **Dependency installation**: `uv pip install` installs a fixed set of heavy ML/image libraries (`torch`, `torchvision`, `transformers`, `safetensors`, `pillow`, `numpy`, `einops`, `kornia`, `timm`, `omegaconf`, `pyyaml`, `imageio`, `trimesh`, `e3nn`, `addict`, `plyfile`, `matplotlib`).
- **Git-cloned third-party code**: The Depth Anything 3 library is intentionally NOT installed via pip because its `xformers` dependency cannot build on macOS. Instead, `pipeline.py` clones the official repo lazily into `scripts/image-pipeline/.cache/depth-anything-3` on first run and shims `xformers` (referencing ByteDance-Seed/Depth-Anything-3 issue #11). This is a manual vendoring strategy for one problematic dependency.
- **No `requirements.txt` / `pyproject.toml`**: Dependencies are declared inline in the shell script rather than in a standard Python manifest file.

### Database migrations (Drizzle)
- Drizzle ORM and Drizzle Kit are declared as npm dev dependencies (`drizzle-orm`, `drizzle-kit`) and migrations live under `drizzle/` as numbered SQL files plus `drizzle/meta/_journal.json`. Migration generation/pushing is wired through npm scripts (`db:generate`, `db:push`, `db:studio`).

### Conventions observed
- All runtime and dev dependencies are declared centrally in `package.json`; nothing is imported without a corresponding entry.
- Lockfiles are committed so builds are reproducible across environments.
- Heavy Python ML dependencies are isolated in their own venv to avoid polluting the global Node.js project environment.
- One Python dependency (Depth Anything 3) is handled as an ad-hoc git clone rather than a package-manager-managed dependency.