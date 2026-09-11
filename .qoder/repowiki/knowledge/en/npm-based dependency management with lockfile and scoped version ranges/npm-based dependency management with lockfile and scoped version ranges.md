---
kind: dependency_management
name: npm-based dependency management with lockfile and scoped version ranges
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - .gitignore
    - README.md
---

## System / Approach

The project uses **npm** as its package manager for a single-package Next.js application. Dependencies are declared in `package.json` under `dependencies` (runtime) and `devDependencies` (build/tooling), and the resolved, pinned versions are captured in `package-lock.json` (lockfileVersion 3). There is no monorepo workspace configuration — the root `package.json` is the only manifest.

## Key files

- `package.json` — declares all runtime and dev dependencies, plus npm scripts that orchestrate DB setup/migration (`db:setup`, `db:migrate`, `db:push`, `db:generate`) and data-pipeline tasks via `tsx`.
- `package-lock.json` — full deterministic lockfile pinning every transitive dependency to an exact version and integrity hash from `https://registry.npmjs.org/`.
- `.gitignore` — ignores `.yarn/*`, `yarn-debug.log*`, `yarn-error.log*`, `.pnpm-debug.log*`; these entries exist but are unused since the project does not use Yarn or pnpm.
- `README.md` — documents multiple install commands (`yarn dev`, `pnpm dev`, `bun dev`), indicating the codebase is intended to be runnable with any of those managers, even though only npm artifacts are committed.

## Architecture and conventions

- **Single-package layout**: All source lives under `src/` and `scripts/`; there are no sub-packages, so dependency resolution is flat.
- **Version ranges**: Runtime dependencies use caret ranges (e.g. `^6.3.1`, `^0.45.1`, `^12.6.0`) allowing minor/patch updates, while core framework packages like `next` and `react`/`react-dom` are pinned to exact versions (`16.0.10`, `19.2.0`). Dev tooling similarly uses caret ranges (`^5`, `^9`, `^4`).
- **Lockfile-only determinism**: The repo commits `package-lock.json` but does not vendor `node_modules`. Builds rely on the lockfile to resolve identical trees across environments.
- **No private registry or vendoring**: No `.npmrc`, no `workspaces`, no `pnpm-workspace.yaml`, no `yarn.lock`, no `bun.lockb`. All packages resolve against the public npm registry.
- **Scripts as dependency entry points**: Heavy tooling (`drizzle-kit`, `tsx`, `eslint`, `next`) is invoked through npm scripts rather than global installs, keeping tool versions tied to the lockfile.

## Conventions and constraints

- Dependencies must be added to `package.json` (not installed globally); the npm scripts in `package.json` are the canonical way to run build, migration, and data-pipeline tasks.
- The lockfile is the source of truth for reproducible installs; changes to `package.json` should be followed by regenerating `package-lock.json`.
- Although README mentions `yarn`, `pnpm`, and `bun` as alternative runners, only npm artifacts are tracked in version control — switching managers without re-locking would break reproducibility.
- No per-directory or per-script dependency manifests exist; `scripts/` utilities import Node modules directly and depend on the root lockfile.