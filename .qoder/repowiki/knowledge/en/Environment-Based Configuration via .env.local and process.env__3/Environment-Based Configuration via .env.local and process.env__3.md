---
kind: configuration_system
name: Environment-Based Configuration via .env.local and process.env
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
    - src/app/api/contact-report/route.ts
    - src/lib/cardImagePipeline.ts
---

## What system/approach is used

The project uses a flat, file-based environment configuration approach built on Node.js `process.env`. There is no dedicated config library or typed configuration module; instead, runtime settings are loaded directly from the `.env.local` file at the repository root. Build-time tooling (Drizzle Kit) explicitly loads `.env.local` via `dotenv.config({ path: '.env.local' })`, while Next.js serverless functions and client code read values through `process.env` and the `NEXT_PUBLIC_*` prefix for values that must be bundled into the browser bundle.

## Key files and packages

- `.env.local` — single source of truth for all secrets and runtime configuration (Firebase, Neon/Postgres, Cloudflare R2, SMTP, Google APIs, Modal image pipeline, admin email).
- `next.config.ts` — Next.js build/runtime configuration (Turbopack root, unoptimized images, allowed remote image patterns for R2 and Google user content). No env vars are read here; it is purely declarative.
- `drizzle.config.ts` — Drizzle Kit migration/config loader; calls `dotenv.config({ path: '.env.local' })` then reads `DATABASE_URL` to connect to Neon.
- `src/db/index.ts` — Database client bootstrap; throws if `DATABASE_URL` is missing, then constructs a Neon HTTP client with `neon(process.env.DATABASE_URL)` and wraps it in Drizzle ORM.
- `src/lib/firebase.ts` — Client-side Firebase SDK initialization using `NEXT_PUBLIC_FIREBASE_*` env vars; singleton pattern via `getApps()` to avoid re-initialization.
- `src/lib/firebaseAdmin.ts` — Server-side Firebase Admin SDK initialization using `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PROJECT_ID`; includes a guard that logs a warning and returns undefined when credentials are absent.
- `src/app/api/contact-report/route.ts` — Example of runtime env validation: a local `getRequiredEnvValue(name)` helper throws `Missing required environment variable: <name>` for any missing SMTP/contact env var, with a `SMTP_TRUE_VALUES` set normalizing boolean-like strings for `SMTP_SECURE`.
- `src/lib/cardImagePipeline.ts` — Centralized reader for the external Modal image-processing endpoint (`CARD_IMAGE_MODAL_URL`, `CARD_IMAGE_MODAL_SECRET`); validates both are present before proceeding and documents the expected env vars in its JSDoc.

## Architecture and conventions

1. **Single `.env.local` file** — All secrets and per-environment values live in one file at the repo root. There are no separate `.env.development`, `.env.production`, or YAML/TOML config files checked in.
2. **Client vs server secret separation via naming convention** — Values consumed by the browser bundle use the `NEXT_PUBLIC_` prefix (e.g. `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_STACK_PROJECT_ID`). Server-only secrets (database URLs, SMTP passwords, Firebase Admin private key, R2 keys, Modal tokens) are plain env vars without that prefix.
3. **Per-feature env groups** — Variables are grouped by service in `.env.local`: Firebase client/admin, Cloudflare R2 (with `PROD_CLOUDFLARE_R2_*` overrides), Neon Postgres (with `DATABASE_URL`, `PROD_DATABASE_URL`, plus legacy `PG*` / `POSTGRES_*` aliases), SMTP, Google APIs, Wikimedia OAuth, Modal image pipeline, and admin contact email.
4. **Fail-fast bootstrapping** — Critical services throw immediately on startup if their required env is missing:
   - `src/db/index.ts` throws `DATABASE_URL is not defined in environment variables`.
   - `src/lib/cardImagePipeline.ts` throws when `CARD_IMAGE_MODAL_URL` or `CARD_IMAGE_MODAL_SECRET` are absent.
   - `src/app/api/contact-report/route.ts` throws via `getRequiredEnvValue` for each missing SMTP/contact variable.
5. **Graceful degradation for optional services** — `firebaseAdmin.ts` does not crash when Admin SDK credentials are missing; it logs `Firebase Admin SDK credentials not configured` and returns `{ app: undefined, auth: undefined }`, allowing the rest of the API to function without Admin features.
6. **Build-tool-specific env loading** — Only Drizzle Kit explicitly invokes `dotenv.config({ path: '.env.local' })` because it runs outside the Next.js runtime. Next.js automatically exposes `process.env` to server routes and client code based on the `NEXT_PUBLIC_` convention.
7. **Hardcoded defaults for non-secret toggles** — Some behavior is controlled by inline constants rather than env vars (e.g. `PRESIGNED_UPLOAD_EXPIRES_SECONDS = 900`, `MODAL_REQUEST_TIMEOUT_MS = 900_000`, `SMTP_TRUE_VALUES = new Set(["1", "true", "yes"])`).

## Conventions and constraints

- **All secrets must be placed in `.env.local`**; nothing is committed to version control (`.env.local` is implicitly gitignored by Next.js conventions and the repo's `.gitignore`).
- **Database connections require `DATABASE_URL`** — the DB client will throw at import time if it is not defined, making this a hard requirement for any script or route that imports `@/db`.
- **Contact/email endpoints require a full set of SMTP variables** (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `CONTACT_EMAIL`); missing values surface as a `Missing required environment variable` error, which the route maps to a `Contact email delivery is not configured` response.
- **Client-facing Firebase config must use `NEXT_PUBLIC_` prefixed variables** so they are safely exposed to the browser bundle; server-only Firebase Admin credentials must NOT be prefixed.
- **Optional services should check for their env vars and degrade gracefully** — the Admin SDK pattern (warn + return undefined) is the model used elsewhere for non-critical integrations.
- **External service URLs and secrets are always read at call time from `process.env`**, never cached at module load, so changes to environment variables take effect on the next request without restart.