---
kind: configuration_system
name: Environment-Driven Configuration via process.env and Per-Module Loaders
category: configuration_system
scope:
    - '**'
source_files:
    - next.config.ts
    - drizzle.config.ts
    - src/db/index.ts
    - src/lib/r2.ts
    - src/lib/firebaseAdmin.ts
    - src/lib/firebase.ts
    - src/lib/gemini.ts
    - src/app/api/contact-report/route.ts
---

## What system/approach is used

The application uses a flat, environment-variable-driven configuration approach. There is no centralized config module or typed settings object; instead, each subsystem reads `process.env` directly at module load time. The only file-based loader is Drizzle Kit's `dotenv.config({ path: '.env.local' })` in `drizzle.config.ts`, which loads `.env.local` before the database client is created. Runtime configuration values are expected to be provided by the hosting platform (Vercel) as environment variables.

## Key files and packages

- `next.config.ts` — Next.js build-time configuration (Turbopack root, image remotePatterns for R2/Google). No env vars are read here; it is purely static.
- `drizzle.config.ts` — Loads `.env.local` via `dotenv` and reads `DATABASE_URL` for schema migrations.
- `src/db/index.ts` — Creates the Neon HTTP client from `DATABASE_URL`; throws if missing.
- `src/lib/r2.ts` — Reads Cloudflare R2 credentials (`CLOUDFLARE_R2_ACCOUNT_ID`, `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `CLOUDFLARE_R2_BUCKET_NAME`, `CLOUDFLARE_R2_PUBLIC_URL`, `PROD_CLOUDFLARE_R2_PUBLIC_URL`) and conditionally constructs an `AwsClient`; asserts all required keys before use.
- `src/lib/firebaseAdmin.ts` — Lazily initializes Firebase Admin SDK using `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PROJECT_ID`; warns and returns undefined when not configured.
- `src/lib/firebase.ts` — Reads `NEXT_PUBLIC_FIREBASE_*` variables for client-side Firebase initialization.
- `src/lib/gemini.ts` — Reads `GEMINI_API_KEY` (with empty-string fallback) to initialize Google GenAI.
- `src/app/api/contact-report/route.ts` — Reads SMTP settings (`SMTP_FROM`, `SMTP_SECURE`) with defaults.
- `src/app/api/dashboard/*.ts` — Reads `ADMIN_EMAIL` for dashboard notifications.

## Architecture and conventions

1. **Per-module env loading.** Each feature area owns its own environment variable names and reads them inline where needed rather than through a shared config accessor. This means there is no single source of truth for configuration keys.

2. **Secrets vs public config distinction via naming convention.**
   - Server-only secrets use plain `process.env.*` (e.g. `DATABASE_URL`, `CLOUDFLARE_R2_*`, `FIREBASE_ADMIN_*`, `GEMINI_API_KEY`).
   - Client-bundled values use the `NEXT_PUBLIC_` prefix (e.g. `NEXT_PUBLIC_FIREBASE_*`), which Next.js automatically exposes to the browser bundle.

3. **Fail-fast vs graceful degradation.**
   - Database access (`src/db/index.ts`) throws immediately if `DATABASE_URL` is absent, making misconfiguration obvious at startup.
   - R2 storage (`src/lib/r2.ts`) builds a null client when credentials are missing and uses an `assertR2Configured` helper that throws only when a method requiring R2 is actually called.
   - Firebase Admin (`src/lib/firebaseAdmin.ts`) logs a warning and returns `{ app: undefined, auth: undefined }` when credentials are missing, allowing the rest of the server to run without admin features.
   - Gemini moderation (`src/lib/gemini.ts`) falls back to an empty API key string, so calls may fail downstream but do not crash on import.

4. **Environment-specific overrides.** R2 supports two public URL endpoints: `CLOUDFLARE_R2_PUBLIC_URL` and `PROD_CLOUDFLARE_R2_PUBLIC_URL`. The `extractR2Key` function tries both in order, enabling different domains per deployment without code changes.

5. **Build-time vs runtime split.** `next.config.ts` contains only static build-time options (image optimization disabled, allowed remote hostnames). All runtime behavior is driven by environment variables consumed at request time.

## Conventions and constraints

- **No `.env` committed to version control.** Only `drizzle.config.ts` explicitly references `.env.local` for local migration tooling; production deployments rely on platform-provided env vars.
- **Required env vars are enforced at first use**, not at import time, except for `DATABASE_URL` which is checked eagerly in `src/db/index.ts`.
- **Configuration keys are ad-hoc and undocumented in-code.** New services introduce new `process.env.*` names directly in their module rather than registering them centrally.
- **Public vs private boundary is enforced by the `NEXT_PUBLIC_` prefix convention** used exclusively for Firebase client configuration exposed to the browser.
- **Optional integrations guard themselves**: R2, Firebase Admin, and Gemini all handle missing configuration gracefully (null client, warning, or empty key) so the app can start even when those services are not configured.