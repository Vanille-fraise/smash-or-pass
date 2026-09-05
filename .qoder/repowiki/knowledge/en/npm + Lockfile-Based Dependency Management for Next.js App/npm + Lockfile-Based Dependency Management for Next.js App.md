---
kind: dependency_management
name: npm + Lockfile-Based Dependency Management for Next.js App
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - .gitignore
---

## System / Approach

The project uses **npm** as its package manager with a **`package-lock.json` lockfile** (lockfileVersion 3) to pin every transitive dependency. There is no vendoring of JavaScript dependencies — all third-party packages are resolved from the public npm registry (`https://registry.npmjs.org/`) at install time.

## Key Files

- `package.json` — declares runtime `dependencies` and `devDependencies`, plus npm scripts that orchestrate build, dev, linting, data ingestion, and database migrations via `drizzle-kit`.
- `package-lock.json` — fully pinned lockfile that records exact versions and integrity hashes for every installed package; this is the source of truth for reproducible installs.
- `.gitignore` — ignores `node_modules/` and also contains legacy Yarn/PNPM noise (`.yarn/*`, `yarn-debug.log*`, `yarn-error.log*`, `.pnpm-debug.log*`), confirming those managers are not used in practice.
- `scripts/*.ts` / `scripts/*.mjs` — ad-hoc Node/TS scripts invoked via `npx tsx` from npm scripts for DB setup, migration, data import, image processing, etc. They are part of the build pipeline but do not declare their own separate manifests.

## Architecture and Conventions

- **Single manifest**: All JS/TS dependencies live in one root `package.json`; there are no workspaces or sub-package manifests.
- **Caret ranges (`^`)**: Most dependencies use caret version ranges (e.g. `"next": "16.0.10"`, `"react": "19.2.0"`, `"framer-motion": "^12.23.26"`), allowing minor/patch updates while keeping major-version compatibility. A few core packages are pinned exactly (Next, React, React DOM).
- **Lockfile-driven installs**: The presence of `package-lock.json` means `npm ci` / `npm install` will always resolve to the same tree, ensuring deterministic builds across environments.
- **No private registry**: No `.npmrc`, `NPM_CONFIG_REGISTRY`, or private-scoped packages were found. All packages resolve against the default public npm registry.
- **No vendoring**: There is no `vendor/`, `third_party/`, or equivalent directory for checked-in JS libraries.
- **Build-time toolchain**: Dev-only tooling (TypeScript, ESLint, Tailwind v4, PostCSS, Drizzle Kit) is isolated under `devDependencies` and invoked through npm scripts rather than global installs.
- **Database schema as code**: Drizzle ORM migrations live under `drizzle/` (SQL files + `drizzle/meta/_journal.json`) and are generated/pushed via `drizzle-kit` commands defined in `package.json` scripts (`db:generate`, `db:push`, `db:studio`).

## Conventions and Constraints

- Dependencies are declared explicitly in `package.json`; nothing is expected to be installed globally.
- Reproducible installs are enforced by committing `package-lock.json` alongside `package.json`.
- Scripts in `package.json` are the single entry point for running the app (`dev`, `build`, `start`), linting (`lint`), and data/migration tasks (`db:*`, `data:*`).
- Legacy Yarn/PNPM references in `.gitignore` are vestigial — they are ignored but not configured anywhere; the project exclusively uses npm.