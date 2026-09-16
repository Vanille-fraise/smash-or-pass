---
kind: dependency_management
name: Node.js/npm + Python venv Dependency Management
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - drizzle.config.ts
    - drizzle/meta/_journal.json
    - scripts/.venv
---

## System Overview

This repository is a Next.js application that manages dependencies through two isolated systems:

1. **Node.js/npm** for the web application and tooling (Next.js, React, Three.js, Drizzle ORM, Firebase, etc.)
2. **Python virtual environment** (`scripts/.venv/`) for Python-based scripts used in data processing pipelines.

There is no vendoring of third-party code — all dependencies are resolved at install/build time from public registries.

## Node.js Dependencies

- **Package manager**: npm, with `package-lock.json` present at the repository root to lock exact dependency versions.
- **Project scope**: The project is marked `"private": true`, so it is not published to any registry; only internal consumption matters.
- **Runtime dependencies** include: Next.js 16, React 19, Three.js, Framer Motion, DND Kit, Firebase (client + admin), Drizzle ORM + kit, Cheerio, ColorThief, Nodemailer, AWS4Fetch, Google GenAI, Recharts, UUID, and related type packages.
- **Dev dependencies** include TypeScript, ESLint with `eslint-config-next`, Tailwind CSS v4 via `@tailwindcss/postcss`, and type definitions for runtime deps.
- **No private registry or `npmrc` configuration** was found in the repository; dependencies resolve from the default npm registry.
- **Scripts as entry points**: All dependency usage goes through `package.json` scripts (e.g., `dev`, `build`, `db:push`, `db:generate`, `db:studio`, `lint`, and various `data:*` commands). Scripts invoke tools via `npx tsx ...` or `drizzle-kit ...`, avoiding global installs.

## Database Migration Dependencies

- **Drizzle ORM** (`drizzle-orm`, `drizzle-kit`) is configured via `drizzle.config.ts`, which reads `DATABASE_URL` from `.env.local` and generates SQL migrations into the `./drizzle/` directory.
- Migrations are stored as versioned SQL files under `drizzle/0000_*.sql` … `drizzle/0008_*.sql`, with metadata snapshots under `drizzle/meta/` and a `_journal.json` tracking migration order. This is the repo's database schema dependency management — schema changes are committed alongside code.

## Python Dependencies

- A Python virtual environment exists at `scripts/.venv/` (currently empty aside from interpreter artifacts), indicating Python scripts are intended to run in an isolated environment rather than system-wide.
- Python scripts exist under `scripts/` (e.g., `download_quiz_exaustive.py`, `python_serv_r2_test.py`). No `requirements.txt`, `pyproject.toml`, or `Pipfile` was found in the repository tree shown, so Python dependency pinning is not managed via a checked-in manifest in this snapshot.

## Build-Time Conventions

- `next dev` and `next build` are the primary build commands; they pre-run `scripts/db-setup.ts` and `scripts/migrate.ts` via `npx tsx`, ensuring the database schema is up-to-date before the app starts.
- Linting runs via `eslint` (configured by `eslint.config.mjs`); no separate dependency file for lint rules beyond what `eslint-config-next` provides.

## Constraints Observed

- All Node.js dependencies use caret ranges (e.g., `^12.6.0`, `^0.185.1`), allowing minor/patch updates within the major version while `package-lock.json` pins the exact resolved tree.
- The project is private-only; there is no `publish` script or registry configuration, so dependency updates are local to development and CI.
- Third-party libraries are never vendored into source control — only manifests and lockfiles are tracked.