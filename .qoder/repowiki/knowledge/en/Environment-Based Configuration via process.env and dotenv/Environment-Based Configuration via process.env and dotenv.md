---
kind: configuration_system
name: Environment-Based Configuration via process.env and dotenv
category: configuration_system
scope:
    - '**'
source_files:
    - .env.local
    - drizzle.config.ts
    - src/db/index.ts
    - next.config.ts
    - src/lib/firebase.ts
    - src/lib/firebaseAdmin.ts
    - src/lib/gemini.ts
    - src/app/api/contact-report/route.ts
    - package.json
---

## What system/approach is used

The project uses a flat, environment-variable-driven configuration approach with no centralized config module. All runtime settings are read directly from `process.env` at startup or on first use. The only explicit `.env` loader lives in `drizzle.config.ts`, which calls `dotenv.config({ path: '.env.local' })` before reading `DATABASE_URL`. A `.env.local` file exists at the repository root and is the primary place for secrets and service credentials.

## Key files and packages

- `.env.local` — root-level environment file holding secrets (database URL, SMTP, Firebase, Gemini keys, etc.).
- `drizzle.config.ts` — loads `.env.local` via `dotenv` and reads `DATABASE_URL` for Drizzle migrations.
- `src/db/index.ts` — validates that `DATABASE_URL` is present at import time, throws if missing; constructs the Neon/Drizzle client.
- `next.config.ts` — Next.js build/runtime config (image remote patterns for R2 and Googleusercontent); no env vars here.
- `src/lib/firebase.ts` — client-side Firebase SDK initialized from `NEXT_PUBLIC_FIREBASE_*` variables (these are baked into the browser bundle).
- `src/lib/firebaseAdmin.ts` — server-side Firebase Admin SDK initialized from `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PROJECT_ID`; returns undefined gracefully when credentials are absent.
- `src/lib/gemini.ts` — creates a `GoogleGenAI` instance using `GEMINI_API_KEY` (defaults to empty string so moderation can degrade gracefully).
- `src/app/api/contact-report/route.ts` — centralizes SMTP configuration (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_SECURE`, `CONTACT_EMAIL`) behind a `getMailConfiguration()` helper that enforces required values via a local `getRequiredEnvValue` helper throwing `Missing required environment variable: <name>`.
- `package.json` scripts — `dev` and `build` both invoke `scripts/db-setup.ts` and `scripts/migrate.ts`, which are the entry points where `.env.local` must be present for database operations.

## Architecture and conventions

1. **No shared config object.** Each subsystem imports `process.env` directly where it needs its own variables. There is no single `config.ts` or typed configuration registry.
2. **Client vs server separation via env var naming.** Variables prefixed `NEXT_PUBLIC_` (Firebase) are intentionally consumed by client code and shipped to the browser. All other secrets stay server-only.
3. **Fail-fast for critical dependencies.** `src/db/index.ts` throws immediately if `DATABASE_URL` is missing, making misconfiguration obvious at startup rather than later during a query.
4. **Graceful degradation for optional services.** `firebaseAdmin.ts` logs a warning and returns `{ app: undefined, auth: undefined }` when admin credentials are not set, allowing the app to run without Firebase Admin features. `gemini.ts` passes an empty API key so the moderation call degrades to an error response instead of crashing.
5. **Per-feature validation helpers.** The contact route defines a small `getRequiredEnvValue(name)` helper that trims and throws a descriptive error for any missing SMTP/env variable, keeping validation logic co-located with usage.
6. **Tooling-specific env loading.** Only `drizzle.config.ts` explicitly invokes `dotenv.config()`, because Drizzle Kit runs outside the Next.js runtime and does not auto-load `.env.local`. Other tooling relies on the platform (Next.js dev/build/start) to load `.env.local` automatically.
7. **Build-time image allowlist.** `next.config.ts` hard-codes allowed remote image hostnames (`*.r2.cloudflarestorage.com`, `*.r2.dev`, `lh3.googleusercontent.com`) rather than reading them from env, since these are deployment policy decisions.

## Conventions and constraints

- **Secrets live in `.env.local`** and are not committed (the repo has a `.gitignore` and the file is listed in the root tree). Production environments supply equivalent variables through their platform (Vercel environment variables, Docker env, etc.).
- **Database URL is mandatory.** `src/db/index.ts` enforces `DATABASE_URL` at module load time; omitting it causes an immediate thrown error.
- **SMTP fields are validated at request time.** The contact report route requires `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `CONTACT_EMAIL`; missing values produce a 500 JSON response with the message "Contact email delivery is not configured." `SMTP_FROM` falls back to `SMTP_USER`, and `SMTP_SECURE` accepts `"1" | "true" | "yes"` (case-insensitive) as truthy.
- **Firebase Admin is optional.** If `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_ADMIN_CLIENT_EMAIL`, or `FIREBASE_ADMIN_PROJECT_ID` are absent, the module warns once and returns undefined clients — callers must handle the absence.
- **Gemini moderation is optional.** `GEMINI_API_KEY` defaults to `""`; when missing the moderation call fails inside `checkCardContent` / `checkListMetadata` and returns `{ appropriate: true, error: true, reason: "API error - could not verify content" }`, so the feature degrades safely.
- **Node environment gating.** Some preview routes check `process.env.NODE_ENV !== "development"` to gate functionality based on the runtime environment.
- **Migration/tooling require `.env.local` explicitly.** Because `drizzle-kit` runs as a separate Node process, `drizzle.config.ts` manually loads `.env.local` via `dotenv.config({ path: '.env.local' })`; this pattern should be followed by any new CLI scripts that need env vars.