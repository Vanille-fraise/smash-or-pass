---
kind: configuration_system
name: Environment-Driven Configuration with Dev Tuning Panel
category: configuration_system
scope:
    - '**'
source_files:
    - next.config.ts
    - drizzle.config.ts
    - src/db/index.ts
    - src/lib/constants.ts
    - src/lib/firebase.ts
    - src/lib/firebaseAdmin.ts
    - src/lib/gemini.ts
    - src/app/api/contact-report/route.ts
    - src/lib/tuning/groups.ts
    - src/lib/tuning/types.ts
    - src/lib/tuning/writeDefaults.ts
---

## What system/approach is used

The application uses a hybrid configuration approach built on top of Next.js:

1. **Runtime environment variables** (`process.env`) are the primary mechanism for all external secrets and service credentials (database, Firebase, Gemini, SMTP, R2). There is no centralized config loader — each module reads `process.env` directly at import or request time.
2. **Build-time / framework config files**: `next.config.ts` holds Next.js image remote patterns; `drizzle.config.ts` loads `.env.local` via `dotenv` to configure database migrations.
3. **Hardcoded constants** in `src/lib/constants.ts` define UI/animation tuning values (swipe thresholds, animation durations, rotation limits) that are treated as immutable defaults.
4. **A dev-only source-code rewriting tuning panel** under `src/lib/tuning/` lets developers adjust selected parallax/swipe card parameters by persisting changes back into the TypeScript source file using the TypeScript compiler API.

## Key files and packages

- `next.config.ts` — Next.js runtime config (image optimization disabled, allowed remote image hosts).
- `drizzle.config.ts` — Drizzle Kit migration config; loads `.env.local` and reads `DATABASE_URL`.
- `src/db/index.ts` — Database client initialization; throws if `DATABASE_URL` is missing.
- `src/lib/firebase.ts` — Client-side Firebase init from `NEXT_PUBLIC_*` env vars.
- `src/lib/firebaseAdmin.ts` — Server-side Firebase Admin SDK init from `FIREBASE_ADMIN_*` env vars.
- `src/lib/gemini.ts` — Google GenAI client initialized from `GEMINI_API_KEY`.
- `src/app/api/contact-report/route.ts` — SMTP mailer configured from `SMTP_*`, `CONTACT_EMAIL` env vars; validates required values via a helper.
- `src/lib/constants.ts` — Hardcoded UI/animation tuning constants.
- `src/lib/tuning/groups.ts`, `src/lib/tuning/types.ts`, `src/lib/tuning/writeDefaults.ts` — Dev-only tuning registry and source-writer.

## Architecture and conventions

### Environment variable categories
- **Server-only secrets**: `DATABASE_URL`, `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PROJECT_ID`, `GEMINI_API_KEY`, `SMTP_*`, `CONTACT_EMAIL`, `ADMIN_EMAIL`, `CARD_IMAGE_MODAL_URL`, `CARD_IMAGE_MODAL_SECRET`.
- **Client-exposed keys**: All `NEXT_PUBLIC_FIREBASE_*` variables are read in `src/lib/firebase.ts` and shipped to the browser.
- **Framework-level**: `NODE_ENV` is checked in preview routes to gate development-only behavior.

### Validation strategy
- **Fail-fast**: `src/db/index.ts` throws an error immediately if `DATABASE_URL` is undefined.
- **Per-request validation**: `contact-report/route.ts` defines a `getRequiredEnvValue` helper that trims and throws on missing values, then wraps SMTP config parsing so missing SMTP settings surface as a user-friendly JSON error rather than a server crash.
- **Graceful degradation**: `firebaseAdmin.ts` logs a warning and returns `{ app: undefined, auth: undefined }` when admin credentials are absent instead of crashing.

### Hardcoded vs. tunable defaults
- `src/lib/constants.ts` contains fixed numeric constants for swipe gestures, animation timing, and stack behavior — these are not exposed to any runtime configuration mechanism.
- The parallax/swipe card motion parameters live in `src/lib/parallaxPreview.ts` and are registered in `src/lib/tuning/groups.ts`. Each field declares a `target` pointing to the exact file/symbol/property it rewrites. `writeDefaults.ts` uses the TypeScript compiler API to splice new literal values into the source file while preserving formatting, comments, and type annotations. A whitelist (`ALLOWED_FILES`) restricts writes to `src/lib/parallaxPreview.ts` only.

### Development-only feature gating
- Preview endpoints check `process.env.NODE_ENV !== "development"` before allowing access to the tuning persist route, ensuring the source-writer cannot be invoked in production.

## Conventions and constraints

- **No single config object**: There is no shared `config.ts` that aggregates all environment variables. Each module imports `process.env` directly where needed.
- **Secrets never baked in**: All third-party credentials come exclusively from environment variables at runtime; nothing is committed as default values for secrets.
- **Database URL is mandatory**: Missing `DATABASE_URL` causes an immediate throw at module load time in `src/db/index.ts`.
- **SMTP config is validated per request**: Missing SMTP variables produce a structured JSON error (`Contact email delivery is not configured.`) rather than an unhandled exception.
- **Tuning writes are whitelisted**: Only files listed in `ALLOWED_FILES` can be rewritten by the tuning panel; attempts to write other files throw an error.
- **Tuning values must remain parseable**: After splicing, `writeDefaults.ts` reparses the file and verifies every target symbol still exists; if corruption is detected, the write is aborted.
- **Non-finite numbers are rejected**: `formatLiteral` throws when asked to write `Infinity`, `-Infinity`, or `NaN`.
- **Firebase Admin SDK is optional**: If admin credentials are missing, the module warns and returns undefined clients instead of failing hard, allowing the rest of the app to continue without admin features.