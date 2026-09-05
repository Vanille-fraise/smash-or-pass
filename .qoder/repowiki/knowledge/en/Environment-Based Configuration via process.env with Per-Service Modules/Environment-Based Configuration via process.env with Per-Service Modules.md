---
kind: configuration_system
name: Environment-Based Configuration via process.env with Per-Service Modules
category: configuration_system
scope:
    - '**'
source_files:
    - next.config.ts
    - drizzle.config.ts
    - src/db/index.ts
    - src/lib/firebase.ts
    - src/lib/firebaseAdmin.ts
    - src/lib/r2.ts
    - src/lib/gemini.ts
    - src/app/api/contact-report/route.ts
    - src/i18n-config.ts
    - src/lib/constants.ts
---

## What system/approach is used

The application uses a flat, environment-variable-driven configuration approach. There is no centralized config loader or typed config module; instead, each service/module reads `process.env` directly at import time or inside functions. Runtime configuration values are supplied entirely through environment variables (no `.env` files committed to the repo). Build-time configuration lives in Next.js and Drizzle config files.

## Key files and packages

- **Next.js build config**: `next.config.ts` — static Next.js options (Turbopack root, image optimization disabled, allowed remote image patterns for R2 and Google user content).
- **Drizzle CLI config**: `drizzle.config.ts` — loads `.env.local` via `dotenv` and reads `DATABASE_URL` for schema migrations.
- **Database client**: `src/db/index.ts` — requires `DATABASE_URL` at module load time, throws if missing, then creates a Neon/Drizzle client.
- **Firebase (client)**: `src/lib/firebase.ts` — reads `NEXT_PUBLIC_FIREBASE_*` variables to initialize Firebase App/Auth/Firestore.
- **Firebase Admin (server)**: `src/lib/firebaseAdmin.ts` — reads `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PROJECT_ID`; returns undefined if not configured.
- **Cloudflare R2 storage**: `src/lib/r2.ts` — reads `CLOUDFLARE_R2_ACCOUNT_ID`, `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `CLOUDFLARE_R2_BUCKET_NAME`, `CLOUDFLARE_R2_PUBLIC_URL`, `PROD_CLOUDFLARE_R2_PUBLIC_URL`; guards operations behind an `assertR2Configured` check.
- **Gemini moderation API**: `src/lib/gemini.ts` — reads `GEMINI_API_KEY` (optional, defaults to empty string) to construct a `GoogleGenAI` client.
- **Contact email (SMTP)**: `src/app/api/contact-report/route.ts` — defines a local `getRequiredEnvValue` helper that validates `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `CONTACT_EMAIL`; `SMTP_FROM` and `SMTP_SECURE` are optional with sensible defaults.
- **Dashboard routes**: `src/app/api/dashboard/route.ts`, `src/app/api/dashboard/drilldown/route.ts` — read `ADMIN_EMAIL`.
- **i18n config**: `src/i18n-config.ts` — hard-coded list of supported locales (`en`, `sp`, `fr`, `pt`) and default locale `en`.
- **UI constants**: `src/lib/constants.ts` — hard-coded animation/swipe thresholds and durations.

## Architecture and conventions

1. **Per-service env modules**: Each external dependency (Firebase, R2, Gemini, SMTP, Neon DB) has its own file that reads the relevant `process.env` keys. Consumers import the module rather than reading env themselves.
2. **Strict vs. permissive validation**:
   - Database URL is mandatory at module load time (`throw new Error('DATABASE_URL is not defined...')`).
   - R2 operations are guarded by an `assertR2Configured` assertion that throws if credentials/bucket/public URL are missing.
   - Firebase Admin SDK gracefully degrades: if admin credentials are absent it logs a warning and returns `{ app: undefined, auth: undefined }`.
   - Gemini API key is optional (defaults to `""`); calls still proceed but will fail against the API without a key.
   - SMTP fields are validated per-request via a local `getRequiredEnvValue` helper; missing vars surface as a friendly "Contact email delivery is not configured." response.
3. **Client vs. server env split**: Client-facing Firebase settings use the `NEXT_PUBLIC_` prefix so they are baked into the browser bundle; server-only secrets (DB URL, R2 keys, SMTP creds, Firebase Admin keys) are never prefixed and only read on the server.
4. **No layered config merging**: There is no precedence chain (e.g., env overrides file overrides defaults). Values come straight from `process.env` with minimal coercion (e.g., `Number.parseInt` for `SMTP_PORT`, boolean set lookup for `SMTP_SECURE`).
5. **Build-time vs runtime separation**: `next.config.ts` and `drizzle.config.ts` are evaluated during build/migration tooling and do not depend on runtime env beyond what's needed for those tools (Drizzle explicitly loads `.env.local`).
6. **Hardcoded feature toggles**: Locale list and UI animation constants are inlined in source (`src/i18n-config.ts`, `src/lib/constants.ts`) rather than loaded from env.

## Conventions and constraints

- **Secrets must be provided as environment variables**; no `.env` files are checked in. The only dotenv usage is `drizzle.config.ts` loading `.env.local` for local development of migrations.
- **Mandatory server env**: `DATABASE_URL` must be present before any database code runs; missing it causes an immediate throw.
- **Optional services degrade gracefully**: Missing Firebase Admin credentials produce a console warning and undefined exports; missing Gemini API key allows the module to load but API calls will fail downstream.
- **SMTP configuration is validated at request time**, not module load time, so the route can return a specific 500 error when mail is unconfigured.
- **R2 operations assert full configuration** before performing network calls; partial credential sets cause early errors rather than silent failures.
- **Public URLs for R2 support a production fallback**: `extractR2Key` checks both `CLOUDFLARE_R2_PUBLIC_URL` and `PROD_CLOUDFLARE_R2_PUBLIC_URL` to handle different environments.