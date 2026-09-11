---
kind: configuration_system
name: Environment-Driven Configuration via process.env and dotenv
category: configuration_system
scope:
    - '**'
source_files:
    - next.config.ts
    - src/db/index.ts
    - drizzle.config.ts
    - src/lib/r2.ts
    - src/lib/firebaseAdmin.ts
    - src/lib/gemini.ts
    - src/app/api/contact-report/route.ts
    - src/i18n-config.ts
---

## What system/approach is used

The application uses a **pure environment-variable configuration model** with no dedicated config files, config parsers, or feature-flag framework. All runtime configuration is read directly from `process.env` at module load time (server-side) or build-time for Next.js settings. Secrets and service credentials are injected exclusively through environment variables; there is no `.env` file committed to the repo.

## Key files and packages

- **Next.js build/runtime config**: `next.config.ts` — declares image remote patterns and Turbopack root; no env vars here.
- **Database client**: `src/db/index.ts` — requires `DATABASE_URL` at import time, throws if missing.
- **Drizzle migration tooling**: `drizzle.config.ts` — loads `.env.local` via `dotenv` and reads `DATABASE_URL`.
- **Cloudflare R2 storage**: `src/lib/r2.ts` — reads `CLOUDFLARE_R2_ACCOUNT_ID`, `ACCESS_KEY_ID`, `SECRET_ACCESS_KEY`, `BUCKET_NAME`, `PUBLIC_URL`, `PROD_CLOUDFLARE_R2_PUBLIC_URL`; guards with an `assertR2Configured` helper that throws when credentials are absent.
- **Firebase Admin SDK**: `src/lib/firebaseAdmin.ts` — reads `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PROJECT_ID`; returns `undefined` app/auth when any are missing rather than throwing.
- **Gemini moderation API**: `src/lib/gemini.ts` — reads `GEMINI_API_KEY` (optional fallback to empty string); calls proceed even without a key but will fail at request time.
- **SMTP/contact email**: `src/app/api/contact-report/route.ts` — enforces required SMTP/CONTACT_EMAIL variables via a `getRequiredEnvValue` helper that throws on missing values; exposes a typed `MailConfiguration` object.
- **Preview/dev-only routes**: several `src/app/api/preview/*` routes gate functionality on `process.env.NODE_ENV !== "development"`.
- **i18n locales**: `src/i18n-config.ts` — hardcodes `defaultLocale: 'en'` and `locales: ['en', 'sp', 'fr', 'pt']` as a TypeScript const (not env-driven).
- **Local dev scripts**: `.preview-shots/*.ts` and `scripts/*.ts` explicitly call `config({ path: '.env.local' })` before reading env.

## Architecture and conventions

1. **Server-only env access**: All secrets (`DATABASE_URL`, `FIREBASE_*`, `CLOUDFLARE_R2_*`, `GEMINI_API_KEY`, `SMTP_*`) are read in server-side modules (`src/lib/*`, `src/app/api/*`, `src/db/*`). No `NEXT_PUBLIC_` variables are used anywhere in the codebase, so nothing leaks to the browser bundle.

2. **Fail-fast vs graceful degradation**: The pattern varies by subsystem:
   - Database (`src/db/index.ts`): throws immediately on missing `DATABASE_URL`.
   - R2 (`src/lib/r2.ts`): sets `r2Client = null` when credentials are absent and defers failure to `assertR2Configured` called at use time.
   - Firebase Admin (`src/lib/firebaseAdmin.ts`): logs a warning and returns `undefined` when credentials are missing, allowing callers to handle the absence.
   - Gemini (`src/lib/gemini.ts`): accepts an empty API key and lets the SDK error out on first call.
   - Contact SMTP (`src/app/api/contact-report/route.ts`): throws inside `getRequiredEnvValue`, caught and translated into a user-friendly JSON error.

3. **Single source of truth per subsystem**: Each capability lives in one `src/lib/<service>.ts` file that centralizes its env reads and exports typed helpers (e.g., `r2Client`, `getPresignedUploadUrl`, `extractR2Key`, `getFirebaseAdmin`). Callers never touch `process.env` directly beyond these modules.

4. **Dev vs prod branching**: Feature toggles are done via `process.env.NODE_ENV` checks in preview API routes rather than a feature flag system. There is no separate config file per environment.

5. **Migration/tooling env loading**: Only Drizzle's `drizzle.config.ts` and local scripts under `.preview-shots/` and `scripts/` explicitly invoke `dotenv.config({ path: '.env.local' })`. The Next.js runtime itself relies on the platform injecting env vars.

## Conventions and constraints

- **No config files in source control**: There is no `config/` directory, no YAML/TOML/JSON config, and no `.env.example` committed. Environment variable names are the contract.
- **Required env must be present at startup or first use**: Missing `DATABASE_URL` causes a module-load-time throw; missing R2/Firebase/Gemini keys cause either a null client or a runtime error on first call.
- **Secrets are never hardcoded**: All credentials come from `process.env`; the only non-env constants are i18n locale lists and MIME-type allowlists.
- **Typed configuration objects**: Subsystems like SMTP assemble their env into a typed `MailConfiguration` record before passing it to downstream libraries, reducing accidental misuse of raw env strings.
- **Public URL overrides**: R2 supports optional `PROD_CLOUDFLARE_R2_PUBLIC_URL` as a production override alongside `PUBLIC_URL`, showing a convention of per-environment public endpoint variables.