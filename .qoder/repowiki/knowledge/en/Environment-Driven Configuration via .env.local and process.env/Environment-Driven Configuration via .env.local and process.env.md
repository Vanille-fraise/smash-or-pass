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
    - src/db/index.ts
    - src/lib/firebase.ts
    - src/lib/firebaseAdmin.ts
    - src/lib/r2.ts
    - src/lib/gemini.ts
    - src/lib/cardImagePipeline.ts
    - src/app/api/contact-report/route.ts
---

## What system/approach is used

The application uses a flat, file-based configuration approach centered on a single `.env.local` file at the repository root. All runtime secrets and service endpoints are loaded directly from `process.env` (Next.js built-in environment variable loader) — there is no centralized config module, no YAML/JSON config files, and no feature-flag framework. The only explicit dotenv usage is in `drizzle.config.ts`, which calls `dotenv.config({ path: '.env.local' })` so Drizzle Kit can read `DATABASE_URL` outside of the Next.js runtime.

## Key files and packages

- `.env.local` — the single source of truth for all secrets and service URLs (Firebase, Cloudflare R2, Neon Postgres, SMTP, Gemini, Modal, Google Search, Stack Auth, etc.).
- `next.config.ts` — Next.js build/runtime configuration; image remotePatterns whitelist R2 domains and Google images; no env-driven toggles here.
- `drizzle.config.ts` — loads `.env.local` explicitly via `dotenv` to resolve `DATABASE_URL` for schema migrations.
- `src/db/index.ts` — constructs the Neon HTTP client; throws if `DATABASE_URL` is missing, enforcing that the DB connection string must be present.
- `src/lib/firebase.ts` — initializes Firebase client with `NEXT_PUBLIC_*` variables (exposed to the browser).
- `src/lib/firebaseAdmin.ts` — initializes Firebase Admin SDK with server-only `FIREBASE_ADMIN_*` variables.
- `src/lib/r2.ts` — reads `CLOUDFLARE_R2_*` credentials for object storage.
- `src/lib/gemini.ts` — reads `GEMINI_API_KEY` for Google AI.
- `src/lib/cardImagePipeline.ts` — reads `CARD_IMAGE_MODAL_URL` / `CARD_IMAGE_MODAL_SECRET`; validates both are present before submitting work to the Modal backend.
- `src/app/api/contact-report/route.ts` — defines a local `getRequiredEnvValue(name)` helper that throws when an SMTP-related env var is missing, then maps `SMTP_SECURE` through a `Set(['1','true','yes'])` boolean parser.
- `src/app/api/preview/*` routes — gate development-only endpoints by checking `process.env.NODE_ENV !== 'development'`.

## Architecture and conventions

- **Single-file secrets**: Every secret lives in `.env.local`. There are no per-environment files (no `.env.production`, `.env.development`) — environment separation is achieved by overriding values at deploy time (e.g. `PROD_DATABASE_URL`, `PROD_CLOUDFLARE_R2_*` keys exist alongside dev ones, but code typically reads the non-prefixed names).
- **No config abstraction layer**: Modules import `process.env` directly rather than going through a shared config module. This means each consumer decides how to parse and validate its own variables (e.g. `SMTP_PORT` parsed via `Number.parseInt(..., 10)` in contact-report route; `SMTP_SECURE` normalized via a Set lookup).
- **Browser vs server split via naming convention**: Variables prefixed `NEXT_PUBLIC_` (Firebase keys, Stack project ID/publishable key) are consumed in client-side code and compiled into the bundle; server-only variables (`FIREBASE_ADMIN_*`, `DATABASE_URL`, `SMTP_*`, `CARD_IMAGE_MODAL_*`) are only read inside API routes or server modules.
- **Hard-fail on missing required vars**: `src/db/index.ts` throws immediately if `DATABASE_URL` is absent; `cardImagePipeline.ts` throws if `CARD_IMAGE_MODAL_URL` / `CARD_IMAGE_MODAL_SECRET` are missing; `contact-report/route.ts` wraps every SMTP/env read in `getRequiredEnvValue` which throws on empty strings. Missing configuration results in a startup-time or first-call error rather than silent fallbacks.
- **Optional defaults**: A few variables have sensible defaults (e.g. `SMTP_FROM` falls back to `SMTP_USER`; `GEMINI_API_KEY` falls back to `''`; `NODE_ENV` checks guard dev-only routes). These are the only cases where absence does not cause failure.
- **Development gating**: Several preview API routes (`/api/preview/parallax/file/[...path]`, `/api/preview/parallax/manifest`, `/api/preview/tuning/persist`) check `process.env.NODE_ENV !== 'development'` and reject requests otherwise, using the standard Next.js `NODE_ENV` rather than a custom flag.

## Conventions and constraints

- Secrets are stored as plain text in `.env.local`; there is no encryption, secret manager integration, or template-based injection beyond dotenv.
- Database connections support multiple naming conventions simultaneously (`DATABASE_URL`, `POSTGRES_URL*`, `PGHOST`, `PGUSER`, `PGPASSWORD`, `POSTGRES_PRISMA_URL`), suggesting the codebase was adapted across different tooling (Neon, Prisma, Drizzle) but currently only `DATABASE_URL` is actively consumed.
- Production overrides use a `PROD_` prefix on some keys (`PROD_DATABASE_URL`, `PROD_CLOUDFLARE_R2_BUCKET_NAME`, `PROD_CLOUDFLARE_R2_PUBLIC_URL`, `PROD_CLOUDFLARE_R2_ACCESS_KEY_ID`, `PROD_CLOUDFLARE_R2_SECRET_ACCESS_KEY`); however, most modules still read the unprefixed names, so these `PROD_` variables appear unused by current code paths.
- Feature flags do not exist; behavior switches are driven by `NODE_ENV` checks in specific routes rather than a general-purpose toggle system.
- Validation is ad-hoc and per-module: each consumer parses and validates its own env vars inline instead of sharing a central validator.