---
kind: dependency_management
name: npm-based dependency management with lockfile and scripts
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
---

## System used

This Next.js project manages dependencies through **npm** (Node Package Manager). The manifest is `package.json` and the resolved dependency tree is pinned in `package-lock.json`. There is no vendoring of third-party packages — all dependencies are installed into `node_modules/` at install time.

## Key files

- `package.json` — declares runtime dependencies (`next`, `react`, `drizzle-orm`, `firebase`, `framer-motion`, etc.) and dev dependencies (`typescript`, `eslint`, `tailwindcss`, `@types/*`). Scripts orchestrate build, dev, linting, database migrations (`drizzle-kit push/generate/studio`), and data-import tasks via `tsx`.
- `package-lock.json` — npm lockfile that pins every transitive dependency to an exact version under `https://registry.npmjs.org/...`, ensuring reproducible installs across environments.
- `.gitignore` — excludes `node_modules/` from version control; only `package.json` and `package-lock.json` are committed.
- `scripts/*.ts` / `scripts/*.mjs` — utility scripts invoked via `npm run ...` commands (e.g. `db:setup`, `data:add-hand-subject-lists`, `build-apr-lists`) that depend on the same declared dependencies.

## Architecture and conventions

- **Single workspace**: one `package.json` at the repository root; there are no per-package manifests or workspaces.
- **Version ranges**: most dependencies use caret ranges (`^x.y.z`), allowing minor/patch updates while keeping major versions fixed. A few are pinned to exact versions (e.g. `next: "16.0.10"`, `react: "19.2.0"`, `react-dom: "19.2.0"`).
- **Dev vs runtime split**: UI/runtime libraries go in `dependencies`; tooling (TypeScript, ESLint, Tailwind, type definitions) goes in `devDependencies`.
- **Database layer**: Drizzle ORM (`drizzle-orm` + `drizzle-kit`) is treated as a development-time tool for schema generation/migration, but also used at runtime against Neon Serverless (`@neondatabase/serverless`).
- **Private registry**: none detected. No `.npmrc`, no scoped private registries, no `GOFLAGS -insecure` or similar overrides. All packages resolve from the public `registry.npmjs.org`.
- **Lockfile policy**: `package-lock.json` is present and should be kept in sync with `package.json` changes; it is the source of truth for exact installed versions during CI/build.

## Conventions and constraints

- Dependencies are added by editing `package.json` directly; no separate lockfile-editing tool (like `npm ci` automation beyond standard npm) is configured.
- Build/dev scripts always invoke tools via `npx tsx` or `npx next` rather than relying on globally installed binaries, which keeps tool versions tied to the lockfile.
- Database schema migrations are generated via `drizzle-kit generate` and applied via `drizzle-kit push`, both declared as npm scripts so they run against the locked dependency set.
- No vendoring strategy is used; third-party code lives exclusively in `node_modules/` and is not checked into version control.