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
---

## System / Approach

This project uses **npm** as its package manager for a Next.js (React/TypeScript) application. Dependencies are declared in `package.json` under `dependencies` and `devDependencies`, and the resolved tree is pinned via a `package-lock.json` file (lockfileVersion 3). There is no vendoring of third-party code — all packages are fetched from the public npm registry (`registry.npmjs.org`) at install time.

No private npm registry, `.npmrc`, `verdaccio`, or scoped private packages are present in the repository; the only registry references appear inside `package-lock.json` entries pointing to `https://registry.npmjs.org/...`. The `.gitignore` contains generic exclusions for other package managers (`yarn/*`, `.pnpm-debug.log*`, `yarn-error.log*`), but none of those toolchains are actually used here.

## Key Files

- `package.json` — single source of truth for runtime and dev dependencies, plus npm scripts that orchestrate setup, migration, build, and data tasks.
- `package-lock.json` — deterministic lockfile pinning every transitive dependency version and integrity hash.
- `drizzle.config.ts` — configuration for Drizzle Kit (database schema tooling); not a JS dependency manifest but part of the overall dependency surface.
- `scripts/*.ts` / `scripts/*.mjs` — Node/TS scripts invoked via `npm run` commands (e.g., `db:setup`, `db:migrate`, `data:*`) that depend on the declared packages.

## Architecture and Conventions

- **Single-level dependency declaration**: All third-party libraries are listed directly in `package.json`; there are no workspace/multi-package setups, subproject manifests, or monorepo structures.
- **Version ranges use caret (`^`)**: Most dependencies declare flexible minor/patch ranges (e.g., `"next": "16.0.10"` is pinned exactly, while others like `"framer-motion": "^12.23.26"` allow compatible updates). This means `npm install` can resolve newer patch/minor versions within the range unless the lockfile overrides them.
- **Lockfile-driven installs**: CI or local installs should rely on `package-lock.json` to reproduce the exact dependency graph rather than re-resolving ranges.
- **Scripts centralize tool usage**: Database operations (`drizzle-kit push`, `drizzle-kit generate`, `drizzle-kit studio`) and data ingestion tasks are exposed as npm scripts (`db:push`, `db:generate`, `db:studio`, `data:add-hand-subject-lists`, etc.), keeping the dependency interface uniform across environments.
- **Build-time vs runtime split**: Runtime-only packages (Next.js, React, Firebase, Drizzle ORM, Three.js, etc.) live in `dependencies`; development-only tooling (TypeScript, ESLint, Tailwind v4, PostCSS plugin, type definitions) lives in `devDependencies`.

## Constraints and Rules Observed

- **No vendored node_modules**: The repository does not commit `node_modules/`; dependencies are installed fresh from the registry per install.
- **No private registry or scoped packages**: No `.npmrc`, `npmrc`, `verdaccio`, or `@org/*` scoped packages are configured; all packages come from the public npm registry.
- **Lockfile must be committed**: `package-lock.json` is tracked in the repo, so dependency resolution is expected to be reproducible from this file.
- **Drizzle migrations are versioned separately**: Database schema changes live under `drizzle/` as numbered SQL files (`0000_round_shaman.sql` … `0006_kind_victor_mancha.sql`) with snapshots in `drizzle/meta/`, managed by `drizzle-kit` — this is the project's database dependency/versioning strategy, distinct from npm packages.
- **Other package managers are ignored**: `.gitignore` excludes `yarn/*`, `*.tgz`, `*.zip`, `.pnpm-debug.log*`, and `yarn-error.log*`, indicating the project intentionally does not use Yarn or pnpm despite their presence in the ignore rules.