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
    - src/lib/r2.ts
    - src/lib/firebase.ts
    - src/lib/firebaseAdmin.ts
    - src/lib/gemini.ts
    - src/app/api/contact-report/route.ts
    - package.json
---

## Overview

This Next.js application uses a straightforward environment-variable-driven configuration system. There is no centralized config loader, feature-flag framework, or YAML/JSON config files for runtime settings. Instead, each subsystem reads its own `process.env` keys directly at module load time or inside route handlers.

## Where configuration lives

- **Next.js build/runtime**: `next.config.ts` — hardcodes build-time options (Turbopack root, image optimization disabled, allowed remote image hostnames for Cloudflare R2 and Google user avatars). No env vars are used here; it is purely code-based.
- **Database**: `src/db/index.ts` requires `DATABASE_URL` at startup and throws if missing. `drizzle.config.ts` loads `.env.local` via `dotenv` and reads `DATABASE_URL` to configure Drizzle Kit migrations.
- **Cloudflare R2 storage**: `src/lib/r2.ts` reads `CLOUDFLARE_R2_ACCOUNT_ID`, `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `CLOUDFLARE_R2_BUCKET_NAME`, `CLOUDFLARE_R2_PUBLIC_URL`, and `PROD_CLOUDFLARE_R2_PUBLIC_URL`. It conditionally constructs an `AwsClient`; if credentials are absent, the client is `null` and any operation calls `assertR2Configured`, which throws.
- **Firebase (client SDK)**: `src/lib/firebase.ts` reads `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`, `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` and initializes the Firebase app once using `getApps()` to avoid re-initialization.
- **Firebase Admin (server-side)**: `src/lib/firebaseAdmin.ts` reads `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PROJECT_ID`. If any are missing it logs a warning and returns `undefined` auth rather than throwing.
- **Gemini moderation API**: `src/lib/gemini.ts` reads `GEMINI_API_KEY` (with empty-string fallback) and configures the `GoogleGenAI` client at import time.
- **SMTP / contact reporting**: `src/app/api/contact-report/route.ts` defines required variables `CONTACT_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, with optional `SMTP_FROM` and `SMTP_SECURE`. A helper `getRequiredEnvValue` throws on missing values; the route handler catches this and returns a 500 JSON error indicating email delivery is not configured.
- **Other env usage**: `CARD_IMAGE_MODAL_URL` in `cardImagePipeline.ts`, `ADMIN_EMAIL` in dashboard routes, `NODE_ENV` checks in preview/tuning routes to gate dev-only endpoints.

## Patterns and conventions

1. **Per-module env reading** — Each library file imports `process.env` directly where needed rather than funneling through a single config object. This keeps modules self-contained but scatters the full list of required variables across the codebase.
2. **Fail-fast for critical secrets** — Database (`DATABASE_URL`) and SMTP configuration use explicit `throw new Error(...)` when required variables are missing, so misconfiguration fails early during request handling or startup.
3. **Graceful degradation for non-critical services** — Firebase Admin SDK warns and returns undefined when credentials are absent, allowing the rest of the server to run without admin capabilities.
4. **Client vs server env separation** — Client-facing Firebase config uses the `NEXT_PUBLIC_` prefix (baked into the browser bundle), while server-only secrets (`FIREBASE_ADMIN_*`, `GEMINI_API_KEY`, `CLOUDFLARE_R2_*`, `DATABASE_URL`, `SMTP_*`) stay server-side.
5. **Dotenv for tooling scripts** — `drizzle.config.ts` and several scripts under `.preview-shots/` call `config({ path: '.env.local' })` from the `dotenv` package to load local development secrets outside the Next.js runtime.
6. **Build-time vs runtime split** — Build-time behavior (image domains, Turbopack root) is hardcoded in `next.config.ts`; runtime behavior (database, storage, mail, AI APIs) is driven entirely by environment variables.
7. **No feature flags or toggles** — Feature gating is done via `process.env.NODE_ENV !== "development"` checks in preview/tuning routes rather than a feature flag system.

## Constraints enforced by code

- `DATABASE_URL` must be present; absence causes a thrown error in `src/db/index.ts`.
- R2 operations require all of `ACCOUNT_ID`, `ACCESS_KEY_ID`, `SECRET_ACCESS_KEY`, plus bucket/public URL; missing any triggers an assertion error.
- SMTP endpoint requires `CONTACT_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`; `SMTP_FROM` falls back to `SMTP_USER`, and `SMTP_SECURE` is interpreted as a boolean set of `{"1","true","yes"}`.
- Dashboard and contact-report routes check `NODE_ENV` to restrict certain endpoints to development.
- The `dev` and `build` npm scripts in `package.json` pre-run `scripts/db-setup.ts` and `scripts/migrate.ts` before starting or building, ensuring database schema state is applied from env-driven credentials.