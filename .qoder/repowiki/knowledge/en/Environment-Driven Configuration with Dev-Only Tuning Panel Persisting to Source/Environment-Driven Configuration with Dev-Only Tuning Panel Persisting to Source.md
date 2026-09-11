---
kind: configuration_system
name: Environment-Driven Configuration with Dev-Only Tuning Panel Persisting to Source
category: configuration_system
scope:
    - '**'
source_files:
    - next.config.ts
    - drizzle.config.ts
    - src/db/index.ts
    - src/lib/firebase.ts
    - src/lib/firebaseAdmin.ts
    - src/lib/constants.ts
    - src/lib/parallaxPreview.ts
    - src/lib/tuning/types.ts
    - src/lib/tuning/groups.ts
    - src/lib/tuning/writeDefaults.ts
    - src/app/api/preview/tuning/persist/route.ts
---

## What system/approach is used

The project uses a hybrid configuration approach:

1. **Runtime environment variables** via `dotenv` (loaded explicitly in `drizzle.config.ts` and consumed directly through `process.env.*` throughout the codebase) for secrets, database URLs, Firebase credentials, SMTP settings, and Next.js image remote origins.
2. **Source-code constants** as the single source of truth for application behavior — notably parallax motion parameters, swipe thresholds, animation durations, and color algorithms live as exported `const`s in `src/lib/constants.ts` and `src/lib/parallaxPreview.ts`.
3. **A dev-only tuning pipeline** that lets developers adjust those source constants in-browser and persist changes back into the TypeScript source files using the TypeScript compiler API, so a normal git commit ships the new defaults to production.

There is no centralized config loader or schema validation layer; each module reads only the env vars it needs.

## Key files and packages

- `next.config.ts` — Next.js runtime configuration (Turbopack root, image optimization disabled, allowed remote image hostnames for R2 and Googleusercontent).
- `drizzle.config.ts` — Drizzle Kit configuration; loads `.env.local` via `dotenv` and reads `DATABASE_URL` from `process.env`.
- `src/db/index.ts` — Database client initialization; throws if `DATABASE_URL` is missing at import time.
- `src/lib/firebaseAdmin.ts` — Server-side Firebase Admin SDK singleton initialized from `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PROJECT_ID`.
- `src/lib/firebase.ts` — Client-side Firebase app initialized from `NEXT_PUBLIC_FIREBASE_*` env vars (exposed to the browser).
- `src/lib/constants.ts` — Hardcoded behavioral constants (swipe thresholds, animation timings, rotation limits, stack depth).
- `src/lib/parallaxPreview.ts` — Default motion parameters (`DEFAULT_MOTION_PARAMS`), color algorithm enum/options, display toggles (`DEFAULT_INVERT_DEPTH`, `DEFAULT_SHOW_SUBJECT_SHADOW`), and other preview-specific constants.
- `src/lib/tuning/types.ts` — Shared pure types defining the tunable field model: `TunableValue`, `TunableFieldType`, `TunableTarget`, `TunableField`, `TunableGroup`.
- `src/lib/tuning/groups.ts` — Registry of tunable groups; currently one `PARALLAX_GROUP` mapping UI fields to exact source symbols and properties to rewrite.
- `src/lib/tuning/writeDefaults.ts` — Server-only AST writer that parses target TS files with the TypeScript compiler, splices literal values in place, re-parses to verify integrity, and writes them back.
- `src/app/api/preview/tuning/persist/route.ts` — Next.js API route that validates incoming values against the registry's declared types and options, then delegates to `persistValues`. Guarded by `NODE_ENV !== "development"` returning 404 outside dev.

## Architecture and conventions

### Environment variable loading
- `dotenv` is loaded explicitly in `drizzle.config.ts` with `config({ path: '.env.local' })`; there is no global `.env` loader at app startup. Other modules read `process.env` directly without an intermediate config object.
- Required server-side env vars are validated eagerly: `src/db/index.ts` throws on missing `DATABASE_URL`; `firebaseAdmin.ts` warns and returns undefined when Firebase admin credentials are absent.
- Public vs private keys follow Next.js convention: `NEXT_PUBLIC_FIREBASE_*` vars are consumed by client-side `src/lib/firebase.ts`, while `FIREBASE_ADMIN_*` vars are consumed only server-side.

### Source constants as configuration
- Behavioral knobs (animation speeds, thresholds, visual parameters) are defined as top-level `export const` declarations rather than being injected from env. This keeps the UI deterministic and makes diffs clean.
- The parallax defaults live in `src/lib/parallaxPreview.ts` and are grouped under `DEFAULT_MOTION_PARAMS`, `DEFAULT_COLOR_ALGORITHM`, `DEFAULT_INVERT_DEPTH`, `DEFAULT_SHOW_SUBJECT_SHADOW`.

### Dev-only tuning panel
- A type-safe registry (`types.ts` + `groups.ts`) declares every tunable field with its key, label, type (`number | enum | bool`), allowed options, and the exact `TunableTarget` (file + symbol + optional property) where the default lives.
- The `persistValues` writer uses the TypeScript compiler API to locate declarations by name, splice new literals preserving original formatting/comments/type annotations, re-parse the result to detect corruption, and write only files listed in an allowlist (`ALLOWED_FILES = new Set(["src/lib/parallaxPreview.ts"])`).
- The `/api/preview/tuning/persist` route enforces type safety on the client side: it checks that submitted values match the field's declared type and, for enums, that they are in the allowed list. It also skips writing values that already equal the current default to keep diffs minimal.
- All dev-only preview endpoints (`/api/preview/parallax/*` and `/api/preview/tuning/persist`) short-circuit with 404 when `NODE_ENV !== "development"`.

### Build-time configuration
- `package.json` scripts run `scripts/db-setup.ts` and `scripts/migrate.ts` before `next dev` / `next build`, ensuring the database schema is pushed before the app starts.
- `next.config.ts` disables image optimization (`unoptimized: true`) and whitelists Cloudflare R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) and Google user content hosts for `<Image>` remote sources.

## Conventions and constraints

- **No shared config module**: Each file imports `dotenv` (if needed) and reads `process.env` directly. There is no central `config.ts` or typed config object.
- **Required env vars fail fast**: Missing `DATABASE_URL` throws at import time; missing Firebase admin credentials produce a warning and return `undefined` instead of crashing.
- **Public vs secret env var naming**: Browser-facing config uses the `NEXT_PUBLIC_` prefix (e.g. `NEXT_PUBLIC_FIREBASE_API_KEY`); server-only secrets do not (e.g. `FIREBASE_ADMIN_PRIVATE_KEY`, `DATABASE_URL`).
- **Dev-only features are gated by `NODE_ENV`**: The tuning persist route and preview routes return 404 outside development.
- **Tunable defaults are single-source-of-truth source constants**: The tuning panel never stores tuned values in a database or file store — it rewrites the TypeScript source declarations, so production always runs with committed defaults.
- **AST-based persistence preserves formatting**: The writer splices literal tokens in-place and re-parses the output to ensure the resulting file still compiles and retains all symbols, producing clean human-readable diffs.