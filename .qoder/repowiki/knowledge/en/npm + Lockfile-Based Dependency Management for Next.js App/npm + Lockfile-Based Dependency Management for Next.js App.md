---
kind: dependency_management
name: npm + lockfile-based dependency management for Next.js app
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - drizzle.config.ts
---

## System / Approach

The Smashmaker project uses **npm** as its package manager, declared via the standard `package.json` manifest and a committed `package-lock.json` lockfile (lockfileVersion 3). There is no vendoring of JS dependencies — all third-party packages are resolved from the public npm registry at install time. No `.npmrc`, private registry configuration, or proxy settings were found in the repository.

## Key files

- `package.json` — single source of truth for runtime (`dependencies`) and development (`devDependencies`) packages, plus npm scripts that orchestrate DB migrations, data loading, linting, and builds.
- `package-lock.json` — deterministic lockfile pinning every transitive dependency to an exact version and integrity hash; checked into version control so installs are reproducible across environments.
- `scripts/*.ts` and `scripts/*.mjs` — Node/tsx scripts invoked via `npm run ...` that depend on installed packages (e.g. `drizzle-kit`, `@google/genai`, `cheerio`, `firebase-admin`). They are not bundled into the app but are part of the dev/data toolchain.
- `drizzle.config.ts` — Drizzle ORM config consumed by `drizzle-kit` (a devDependency) during schema generation/push.

## Architecture and conventions

- **Single flat dependency list.** All dependencies live in one `package.json`; there are no workspaces, monorepo sub-packages, or per-feature dependency manifests.
- **Caret ranges (`^x.y.z`) for most libraries**, allowing minor/patch updates within the same major version. A few packages use exact versions (e.g. `next: "16.0.10"`, `react: "19.2.0"`, `react-dom: "19.2.0"`), likely because they must stay tightly aligned with each other.
- **Lockfile-driven reproducibility.** The presence of `package-lock.json` means CI and local installs resolve to the exact same tree regardless of when they run.
- **Scripts encapsulate tooling usage.** Database setup/migration (`db:setup`, `db:push`, `db:generate`, `db:studio`), data import pipelines (`data:add-hand-subject-lists`, `data:hand-subjects`, `data:import-local-lists`, `data:music-hand-subjects`, `data:backfill-card-images`, `data:backfill-foreground`), and build/dev commands are all exposed as `npm run` entries rather than ad-hoc shell invocations.
- **No private registries or scoped auth.** The repo contains no `.npmrc`, `NPM_CONFIG_REGISTRY`, GitHub Packages, Verdaccio, or similar configuration — all packages are pulled from the default npm registry.

## Conventions and constraints

- Dependencies are pinned via caret ranges in `package.json`; the lockfile then locks every transitive dependency to a concrete version. Updating a dependency should be done through `npm update` / `npm install <pkg>@latest` and committing the resulting `package-lock.json` change.
- Runtime vs. dev-time separation is enforced by placing build/tooling packages (`drizzle-kit`, `eslint`, `typescript`, `tailwindcss`, `@tailwindcss/postcss`, type packages) under `devDependencies`, while only runtime packages (`next`, `react`, `framer-motion`, `firebase`, `drizzle-orm`, etc.) go under `dependencies`.
- Scripts assume `node_modules` is present; `dev` and `build` pre-run `scripts/db-setup.ts` and `scripts/migrate.ts` before starting/building the Next.js app, ensuring the database schema is up to date before the app runs.
- There is no documented policy for auditing, vulnerability scanning, or automated dependency updates (no Dependabot, Renovate, or similar config was found). Updates appear to be manual.