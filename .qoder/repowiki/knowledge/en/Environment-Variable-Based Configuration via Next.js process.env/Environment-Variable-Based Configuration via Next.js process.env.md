---
kind: configuration_system
name: Environment-Variable-Based Configuration via Next.js process.env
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
    - src/lib/cardImagePipeline.ts
---

## What system/approach is used

The application uses a flat, environment-variable-driven configuration approach built on Next.js's built-in `process.env` mechanism. There is no centralized config module, schema validator, or feature-flag framework. Each service (database, Firebase, Cloudflare R2, SMTP, Gemini AI) reads its own set of variables directly at module load time or inside route handlers.

Two layers are distinguished:
- **Server-only secrets** — read from `process.env` in server-side code and build-time configs (`src/db/index.ts`, `src/lib/r2.ts`, `src/lib/gemini.ts`, `src/lib/firebaseAdmin.ts`, `drizzle.config.ts`).
- **Client-exposed keys** — prefixed with `NEXT_PUBLIC_` so they are baked into the browser bundle (e.g. Firebase client SDK config in `src/lib/firebase.ts`).

Development tooling loads `.env.local` explicitly via `dotenv` for scripts and Drizzle CLI; production relies on the hosting platform to inject environment variables.

## Key files and packages

- `next.config.ts` — Next.js runtime configuration (Turbopack root, image remotePatterns for R2/Google). No env-based toggles here.
- `drizzle.config.ts` — Drizzle Kit migration config that calls `config({ path: '.env.local' })` then reads `DATABASE_URL`.
- `src/db/index.ts` — Creates Neon HTTP client; throws if `DATABASE_URL` is missing.
- `src/lib/firebase.ts` — Client Firebase SDK init using `NEXT_PUBLIC_FIREBASE_*` variables.
- `src/lib/firebaseAdmin.ts` — Server-side Firebase Admin SDK init using `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PROJECT_ID`; returns undefined auth when credentials are absent.
- `src/lib/r2.ts` — Cloudflare R2 S3-compatible client using `CLOUDFLARE_R2_ACCOUNT_ID`, `ACCESS_KEY_ID`, `SECRET_ACCESS_KEY`, `BUCKET_NAME`, `PUBLIC_URL`, plus optional `PROD_CLOUDFLARE_R2_PUBLIC_URL` fallback.
- `src/lib/gemini.ts` — Google GenAI moderation client using `GEMINI_API_KEY`.
- `src/app/api/contact-report/route.ts` — SMTP mailer using `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_SECURE`, `CONTACT_EMAIL`. Uses a helper `getRequiredEnvValue` that throws on missing values.
- `src/lib/cardImagePipeline.ts` — References `CARD_IMAGE_MODAL_URL` / `CARD_IMAGE_MODAL_SECRET` for an external image modal endpoint.
- Dashboard API routes (`src/app/api/dashboard/*.ts`) — Read `ADMIN_EMAIL` for admin notifications.
- Preview/dev API routes under `src/app/api/preview/*` — Guarded by `process.env.NODE_ENV !== "development"` checks.

## Architecture and conventions

1. **Per-service env groups.** Each integration owns its variable names and reads them in one place:
   - Database: `DATABASE_URL`
   - Firebase client: `NEXT_PUBLIC_FIREBASE_*`
   - Firebase Admin: `FIREBASE_ADMIN_*`
   - R2 storage: `CLOUDFLARE_R2_*` + `PROD_CLOUDFLARE_R2_PUBLIC_URL`
   - SMTP: `SMTP_*` + `CONTACT_EMAIL`
   - Gemini: `GEMINI_API_KEY`
   - Image pipeline: `CARD_IMAGE_MODAL_*`
   - Admin: `ADMIN_EMAIL`

2. **Fail-fast vs graceful degradation.** Required server credentials throw immediately (e.g. `src/db/index.ts` throws when `DATABASE_URL` is missing; `contact-report` route throws via `getRequiredEnvValue`). Optional integrations degrade gracefully — `firebaseAdmin.ts` logs a warning and returns `{ app: undefined, auth: undefined }` when Admin credentials are absent, allowing non-authenticated flows to continue.

3. **No validation layer.** Variables are consumed as raw strings/numbers. Type coercion happens inline (e.g. `Number.parseInt(process.env.SMTP_PORT, 10)` in the contact route). There is no zod/joi schema for environment variables.

4. **Build-time vs runtime separation.** Only `NEXT_PUBLIC_*` variables are intended for the browser; all other secrets stay server-side. Build-time tools (`drizzle.config.ts`, preview-shot scripts) explicitly call `dotenv.config({ path: '.env.local' })` before reading env.

5. **Environment branching via `NODE_ENV`.** Several preview/dev endpoints gate functionality behind `process.env.NODE_ENV !== "development"`, effectively disabling features outside development.

6. **Fallbacks for multi-environment URLs.** R2 public URL resolution tries `PUBLIC_URL` first, then `PROD_CLOUDFLARE_R2_PUBLIC_URL` (see `extractR2Key`), enabling different buckets/URLs per deployment without code changes.

## Conventions and constraints

- Every required server-side secret must be present at runtime; missing `DATABASE_URL` causes a thrown error at module import time.
- SMTP transport requires a strict set of variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `CONTACT_EMAIL`); `SMTP_FROM` falls back to `SMTP_USER`, and `SMTP_SECURE` is interpreted as a boolean via a whitelist of truthy strings (`"1"`, `"true"`, `"yes"`).
- Firebase Admin SDK credentials are optional; when absent, auth verification returns `{ authenticated: false, error: 'Auth not configured' }` rather than crashing.
- R2 operations assert full credential presence via `assertR2Configured` before issuing network requests; missing bucket/public URL raises a descriptive error.
- The project does not use a typed configuration object or schema — adding a new service means adding new `process.env.*` reads in the relevant module.
- Environment files follow the standard Next.js convention: `.env.local` for local overrides, with platform-provided env vars for CI/production deployments.