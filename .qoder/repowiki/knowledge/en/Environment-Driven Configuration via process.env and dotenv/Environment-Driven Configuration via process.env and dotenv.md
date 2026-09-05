---
kind: configuration_system
name: Environment-Driven Configuration via process.env and dotenv
category: configuration_system
scope:
    - '**'
source_files:
    - next.config.ts
    - drizzle.config.ts
    - package.json
    - src/db/index.ts
    - scripts/db-setup.ts
    - src/lib/firebase.ts
    - src/lib/firebaseAdmin.ts
    - src/app/api/contact-report/route.ts
    - src/lib/constants.ts
---

## Overview

This Next.js application uses a straightforward, environment-variable-driven configuration system. There is no centralized config module or feature-flag framework; instead, runtime settings are read directly from `process.env` at startup or on first use, with `.env.local` loaded explicitly by scripts that need it.

## Sources of Configuration

### Build-time / Framework Config Files
- **`next.config.ts`** — Declares Next.js build/runtime options (Turbopack root, image optimization disabled, allowed remote image patterns for R2 and Google user content). No env vars are used here; all values are hard-coded.
- **`drizzle.config.ts`** — Drizzle Kit migration tooling reads `DATABASE_URL` from `.env.local` (loaded via `dotenv`'s `config({ path: '.env.local' })`) and points to the Neon Postgres dialect.
- **`package.json` scripts** — `dev`, `build`, and `db:*` commands orchestrate DB setup/migration before starting Next.js, establishing the expected runtime contract that `DATABASE_URL` must be present.

### Runtime Environment Variables
All runtime configuration is consumed as `process.env.*` reads:

| Area | Env Vars | Where Read | Notes |
|---|---|---|---|
| Database | `DATABASE_URL` | `src/db/index.ts`, `scripts/db-setup.ts`, `drizzle.config.ts` | Required; missing value throws an error in `src/db/index.ts` and exits with code 1 in `scripts/db-setup.ts`. |
| Firebase (client) | `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`, `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | `src/lib/firebase.ts` | Prefixed `NEXT_PUBLIC_` so they are bundled into client-side code. |
| Firebase Admin (server) | `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PROJECT_ID` | `src/lib/firebaseAdmin.ts` | Private key newlines are normalized (`\n` → actual newline); initialization is lazy and guarded — if any credential is missing, a warning is logged and admin auth returns undefined. |
| SMTP / Contact Email | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_SECURE`, `CONTACT_EMAIL` | `src/app/api/contact-report/route.ts` | `SMTP_FROM` falls back to `SMTP_USER`; `SMTP_SECURE` accepts `1/true/yes` strings; missing required vars throw a typed error caught and surfaced as a 500 JSON response. |
| Dashboard / Admin | `ADMIN_EMAIL` | `src/app/api/dashboard/*` routes | Used to gate admin endpoints. |
| Feature gating | `NODE_ENV` | `src/app/api/preview/parallax/...` routes | Development-only preview endpoints are gated behind `process.env.NODE_ENV !== 'development'`. |

### Hardcoded Constants
Application behavior constants (swipe thresholds, animation durations, stack scales, etc.) live in `src/lib/constants.ts` as exported `const` values. These are not configurable at runtime — they are the single source of truth for UI tuning parameters.

## Loading & Layering Pattern

1. **Scripts** (`scripts/db-setup.ts`, `drizzle.config.ts`) explicitly call `dotenv.config({ path: '.env.local' })` before reading `process.env`, so local development secrets are isolated to `.env.local`.
2. **Server-side API routes and lib modules** read `process.env` directly at import time or function call time. There is no shared loader or validation layer — each consumer validates what it needs.
3. **Client-facing config** uses the `NEXT_PUBLIC_*` convention so Next.js bundles those variables into the browser bundle.
4. **Database connection** is created lazily through `src/db/index.ts`, which throws immediately if `DATABASE_URL` is absent, making the missing-config failure loud and early.

## Conventions Observed

- Secrets are never hard-coded; every external service (database, Firebase, SMTP) requires an env var.
- Missing required env vars fail fast: `throw new Error(...)` in `src/db/index.ts`, `process.exit(1)` in `scripts/db-setup.ts`, and a custom `getRequiredEnvValue` helper in the contact route.
- Optional server-side credentials (Firebase Admin) degrade gracefully with a console warning rather than crashing.
- Boolean-like env vars are normalized at read time (e.g., `SMTP_SECURE` checked against a `Set(['1','true','yes'])`).
- Build-time vs runtime separation is enforced by naming: `NEXT_PUBLIC_*` for client-bundled values, plain env names for server-only values.
- There is no schema validation library (e.g., Zod) applied to env vars; validation is ad-hoc per consumer.
- Feature flags are minimal and inline (`NODE_ENV` checks), not a dedicated flag registry.