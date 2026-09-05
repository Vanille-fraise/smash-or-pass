---
kind: configuration_system
name: Environment-Driven Configuration via .env.local and process.env
category: configuration_system
scope:
    - '**'
source_files:
    - .env.local
    - next.config.ts
    - drizzle.config.ts
    - scripts/db-setup.ts
    - src/db/index.ts
    - src/lib/firebase.ts
    - src/lib/firebaseAdmin.ts
    - src/app/api/contact-report/route.ts
---

## What system/approach is used

The application uses a flat, environment-variable-driven configuration approach with no dedicated config library or layered config system. All runtime settings are read directly from `process.env` at startup or request time, sourced from a single `.env.local` file in the repository root (loaded explicitly by scripts and Drizzle tooling). There are no JSON/YAML/TOML config files, no feature-flag framework, and no centralized config module — each subsystem reads its own variables where it needs them.

## Key files and packages

- `.env.local` — the single source of truth for all secrets and runtime values (Firebase, Neon DB, Cloudflare R2, SMTP, Gemini, Google Search, Neon Stack Auth, admin email).
- `next.config.ts` — Next.js build/runtime config (turbopack root, image remotePatterns for R2/Google); contains no env vars; relies on Next's built-in `NEXT_PUBLIC_*` injection for client-side Firebase config.
- `drizzle.config.ts` — loads `.env.local` via `dotenv` (`config({ path: '.env.local' })`) then reads `DATABASE_URL` to configure Drizzle migrations.
- `scripts/db-setup.ts` — also calls `dotenv` with explicit `.env.local` path before running migrations; validates `DATABASE_URL` exists.
- `src/db/index.ts` — throws if `DATABASE_URL` is missing; constructs the Neon HTTP client from it.
- `src/lib/firebase.ts` — client-side Firebase SDK initialized from `NEXT_PUBLIC_FIREBASE_*` env vars (injected by Next into the browser bundle).
- `src/lib/firebaseAdmin.ts` — server-side Admin SDK initialized from `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PROJECT_ID`; guards against missing credentials with a warning and returns undefined.
- `src/app/api/contact-report/route.ts` — demonstrates a local helper `getRequiredEnvValue(name)` that reads `process.env[name]`, trims whitespace, and throws `Missing required environment variable: <name>` if absent; used for SMTP and contact email settings.
- `package.json` scripts — `dev` and `build` both run `scripts/db-setup.ts` and `scripts/migrate.ts` before starting/building, ensuring DB migrations execute with env loaded.

## Architecture and conventions

1. **Single env file**: All configuration lives in `.env.local`. Scripts and Drizzle explicitly load it via `dotenv` with `path: '.env.local'`; the Next.js runtime picks up `NEXT_PUBLIC_*` variables automatically.
2. **No central config loader**: Each module imports `process.env` directly where needed. There is no shared `config.ts` or typed config object.
3. **Client vs server separation via naming convention**:
   - Client-visible config uses the `NEXT_PUBLIC_` prefix (e.g. `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_STACK_PROJECT_ID`) so Next.js bundles them into the browser JS.
   - Server-only secrets use plain names (e.g. `DATABASE_URL`, `FIREBASE_ADMIN_PRIVATE_KEY`, `SMTP_PASS`, `GEMINI_API_KEY`).
4. **Fail-fast on missing required vars**: Database initialization (`src/db/index.ts`) throws immediately if `DATABASE_URL` is absent; the contact API helper throws a descriptive error for any missing SMTP/contact variable.
5. **Graceful degradation for optional server-only config**: The Firebase Admin SDK in `firebaseAdmin.ts` logs a warning and returns `{ app: undefined, auth: undefined }` when admin credentials are missing, rather than crashing.
6. **Boolean/env coercion pattern**: The contact route defines `SMTP_TRUE_VALUES = new Set(['1', 'true', 'yes'])` and normalizes `SMTP_SECURE` through it — a small, localized convention for interpreting string env flags.
7. **Fallbacks within env**: `fromEmail` falls back to `SMTP_USER` if `SMTP_FROM` is not set; some R2 variables have `PROD_` prefixed duplicates for convenience.
8. **Build-time env usage**: `next.config.ts` is purely static (no env reads), keeping build-time and runtime concerns separate.

## Conventions and constraints

- **All secrets must be placed in `.env.local`** (or equivalent per-environment env store on the host platform such as Vercel environment variables) — there is no other mechanism to inject configuration.
- **Database URL is mandatory**: `src/db/index.ts` throws an error at import time if `DATABASE_URL` is undefined; `scripts/db-setup.ts` exits with code 1 if it is missing.
- **Client-facing configuration must use the `NEXT_PUBLIC_` prefix** to be accessible in the browser; non-prefixed env vars are only available in Node/Edge runtime code.
- **Server-only credentials should never be prefixed with `NEXT_PUBLIC_`** (observed pattern: Firebase Admin keys, SMTP password, database URLs, Gemini key, etc.).
- **Optional server features degrade gracefully**: When Firebase Admin credentials are missing, the code warns and continues without admin auth capabilities rather than failing hard.
- **Migrations are idempotent**: `db-setup.ts` catches "already exists" errors and treats them as success, making it safe to run on every deploy.
- **SMTP boolean flags are normalized through an allowlist set** (`SMTP_TRUE_VALUES`) rather than relying on truthy/falsy string parsing.