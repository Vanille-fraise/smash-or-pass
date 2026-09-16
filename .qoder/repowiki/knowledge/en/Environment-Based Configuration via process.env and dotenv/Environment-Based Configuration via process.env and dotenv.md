---
kind: configuration_system
name: Environment-Based Configuration via process.env and dotenv
category: configuration_system
scope:
    - '**'
source_files:
    - next.config.ts
    - drizzle.config.ts
    - src/db/index.ts
    - scripts/db-setup.ts
    - src/lib/r2.ts
    - src/lib/firebase.ts
    - src/lib/firebaseAdmin.ts
    - src/lib/auth.ts
    - src/lib/gemini.ts
    - src/app/api/contact-report/route.ts
    - package.json
---

## What system/approach is used

The application uses a flat, environment-variable-driven configuration model. All runtime configuration — database URLs, cloud storage credentials, third-party API keys, SMTP settings, and feature toggles — is read directly from `process.env` at module load time. There is no centralized config object, schema validation library, or typed configuration loader; each module that needs configuration reads the variables it requires.

For Node-side tooling (Drizzle CLI, migration scripts, preview-shot helpers), `dotenv` is loaded explicitly with `config({ path: '.env.local' })` so that local development secrets are available to scripts that run outside Next.js's built-in env loading.

## Key files and packages

- `next.config.ts` — Next.js build-time configuration (Turbopack root, image remotePatterns for R2/Google). No env vars here; purely static.
- `drizzle.config.ts` — Drizzle Kit configuration; loads `.env.local` via dotenv and reads `DATABASE_URL` for the PostgreSQL dialect.
- `src/db/index.ts` — Database client factory; throws if `DATABASE_URL` is missing, then constructs a Neon HTTP client.
- `scripts/db-setup.ts` — Idempotent migration runner invoked by `npm run db:setup`; also loads `.env.local` and exits with code 1 when `DATABASE_URL` is absent.
- `src/lib/r2.ts` — Cloudflare R2 client; reads `CLOUDFLARE_R2_ACCOUNT_ID`, `ACCESS_KEY_ID`, `SECRET_ACCESS_KEY`, `BUCKET_NAME`, `PUBLIC_URL`, and `PROD_CLOUDFLARE_R2_PUBLIC_URL`. Exposes an `assertR2Configured` guard that throws when any of these are missing.
- `src/lib/firebase.ts` — Client-side Firebase init; reads all values under the `NEXT_PUBLIC_FIREBASE_*` prefix.
- `src/lib/firebaseAdmin.ts` — Server-side Firebase Admin SDK; reads `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PROJECT_ID` and lazily initializes the admin app once.
- `src/lib/auth.ts` — ID token verification helper using the server-side Firebase Admin instance.
- `src/app/api/contact-report/route.ts` — SMTP mailer; reads `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_SECURE`, `CONTACT_EMAIL`. Uses a small helper `getRequiredEnvValue` that throws on missing values.
- `src/lib/gemini.ts` — Google GenAI moderation client; reads `GEMINI_API_KEY` (with empty-string fallback).
- `package.json` — Scripts orchestrate env-dependent setup: `dev` runs `db:setup` + migrations before `next dev`; `build` runs `db-setup` + migrations before `next build`.

## Architecture and conventions

1. **Per-module env reading.** Each module imports `process.env` directly where needed rather than funneling through a central config module. This keeps dependencies simple but means there is no single source of truth for which env vars exist.

2. **Secrets vs public keys naming convention.**
   - Server-only secrets use plain names: `DATABASE_URL`, `CLOUDFLARE_R2_*`, `FIREBASE_ADMIN_*`, `SMTP_*`, `GEMINI_API_KEY`, `ADMIN_EMAIL`, `CARD_IMAGE_MODAL_*`.
   - Browser-bundled keys use the `NEXT_PUBLIC_` prefix (e.g. `NEXT_PUBLIC_FIREBASE_*`) so Next.js exposes them to the client bundle in `src/lib/firebase.ts`.

3. **Fail-fast initialization.** Modules that cannot operate without their dependencies throw immediately:
   - `src/db/index.ts` throws `'DATABASE_URL is not defined in environment variables'` at import time.
   - `scripts/db-setup.ts` calls `process.exit(1)` when `DATABASE_URL` is missing.
   - `src/lib/r2.ts` throws `'Cloudflare R2 is not fully configured on the server.'` inside `assertR2Configured` whenever any of the R2 credentials/bucket/public URL are absent.
   - `src/app/api/contact-report/route.ts` wraps required SMTP/env reads in `getRequiredEnvValue`, which throws `Missing required environment variable: <name>`; the route catches this and returns a 500 JSON error.

4. **Graceful degradation / optional features.** Not every dependency enforces presence:
   - `src/lib/gemini.ts` falls back to an empty API key (`process.env.GEMINI_API_KEY || ''`), allowing the app to start even without Gemini configured.
   - `src/lib/r2.ts` sets `r2Client = null` when credentials are missing, so R2-backed endpoints simply fail later when called rather than at startup.
   - `src/lib/firebaseAdmin.ts` logs a warning and returns `{ app: undefined, auth: undefined }` when Firebase Admin credentials are absent, letting callers handle the unauthenticated case.

5. **Build-time vs runtime split.** Build-time configuration lives in `next.config.ts` and `drizzle.config.ts` as TypeScript modules. Runtime configuration is exclusively environment variables; there are no JSON/YAML/TOML config files consumed at runtime.

6. **Local development env file.** Scripts consistently target `.env.local` via `dotenv.config({ path: '.env.local' })`, keeping local secrets out of version control (the repo has no committed `.env` files).

## Conventions and constraints

- **No typed config schema.** There is no zod/valibot/etc. schema validating env vars at startup; correctness relies on the per-module checks described above.
- **Required env vars must be present at runtime.** The enforced rules are visible in the code: missing `DATABASE_URL` aborts DB access; missing R2 credentials cause upload/delete operations to throw; missing SMTP variables cause the contact endpoint to return a 500 with a specific message.
- **Public vs private env var boundary is explicit.** Only variables prefixed `NEXT_PUBLIC_` are intended for the browser; all other secrets stay server-only.
- **Migrations are idempotent.** `scripts/db-setup.ts` treats "already exists" errors as success, so running it multiple times is safe.
- **Production overrides supported for R2.** The R2 module supports bucket/public URL overrides via function parameters (`bucketOverride`, `publicUrlOverride`) and recognizes both `PUBLIC_URL` and `PROD_CLOUDFLARE_R2_PUBLIC_URL` when extracting keys from URLs.