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
---

This repository uses two separate dependency management systems for its JavaScript/TypeScript application and its Python image-processing scripts.

**Node.js / TypeScript (application)**
- Package manager: **npm**, declared via `package.json` at the repository root.
- Lockfile: `package-lock.json` (lockfileVersion 3) is committed, pinning every transitive dependency to exact versions and integrity hashes. This ensures deterministic installs across environments.
- Versioning style: production dependencies use caret (`^`) ranges (e.g. `next ^16.0.10`, `three ^0.185.1`, `react 19.2.0` pinned exactly), while devDependencies are similarly range-pinned. The project is marked `"private": true`, so it is not published to npm.
- No vendoring of Node modules — `node_modules` is excluded by `.gitignore`; dependencies are fetched from the public npm registry at install time.
- No private npm registry or `.npmrc` configuration was found; all packages resolve against the default npm registry.
- Scripts in `package.json` orchestrate database migrations (`drizzle-kit push/generate/studio`) and data tooling via `npx tsx scripts/*.ts`, but do not manage dependency versions themselves.

**Python (image-processing pipeline under `scripts/image-pipeline/`)**
- Environment manager: **uv** (Astral's uv). `scripts/image-pipeline/setup.sh` requires `uv` installed via Homebrew (`brew install uv`) and creates an isolated virtual environment at `scripts/image-pipeline/.venv` using a fixed interpreter (`--python 3.12`).
- Dependencies are installed imperatively via `uv pip install ...` inside the setup script rather than through a `requirements.txt` or `pyproject.toml`. The pinned set includes `torch`, `torchvision`, `transformers`, `safetensors`, `pillow`, `numpy`, `einops`, `kornia`, `timm`, `omegaconf`, `pyyaml`, `imageio`, `trimesh`, `e3nn`, `addict`, `plyfile`, `matplotlib`.
- A third-party library — **Depth Anything 3** — is intentionally NOT installed via pip because its declared `xformers` dependency cannot build on macOS. Instead, the pipeline lazily clones the official repo into `scripts/image-pipeline/.cache/depth-anything-3` on first run and shims `xformers` as documented in the setup script comments (referencing ByteDance-Seed/Depth-Anything-3 issue #11).
- There is no `requirements.txt`, `Pipfile`, `poetry.lock`, or `pyproject.toml` checked in; the dependency list lives only in `setup.sh`.

**Database schema dependencies**
- Drizzle ORM migrations live under `drizzle/` as numbered SQL files with corresponding snapshots in `drizzle/meta/`. Schema evolution is driven by `drizzle-kit` (declared as a devDependency) via `db:generate` and `db:push` scripts, keeping the SQL migration files as the source of truth for the database schema.

**Key constraints observed**
- Deterministic JS builds rely on the committed `package-lock.json`; changing a `^` range without regenerating the lockfile would alter the resolved tree.
- Python tooling requires `uv` and Python 3.12; running `setup.sh` is the prescribed way to bootstrap the environment.
- The Depth Anything 3 runtime is treated as a vendored clone (cloned into `.cache/`) rather than a pip-installed package.