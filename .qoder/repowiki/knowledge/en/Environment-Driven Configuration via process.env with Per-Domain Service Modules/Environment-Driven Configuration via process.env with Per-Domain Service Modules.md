---
kind: configuration_system
name: Environment-Driven Configuration via process.env with Per-Domain Service Modules
category: configuration_system
scope:
    - '**'
source_files:
    - next.config.ts
    - drizzle.config.ts
    - scripts/db-setup.ts
    - src/db/index.ts
    - src/lib/r2.ts
    - src/lib/firebaseAdmin.ts
    - src/lib/firebase.ts
    - src/lib/gemini.ts
    - src/lib/cardImagePipeline.ts
    - package.json
---

## What system/approach is used

The application uses a **plain `process.env`-based configuration system** with no dedicated config library. All runtime settings — database URLs, API keys, storage credentials, feature toggles — are read directly from Node/Next.js environment variables at module load time. The project also ships a `dotenv` dependency and explicitly loads `.env.local` in CLI/migration scripts (`drizzle.config.ts`, `scripts/db-setup.ts`) so local development can override defaults without committing secrets.

There is **no centralized config object**, no schema validation for env vars (except an explicit `throw` on missing `DATABASE_URL`), and no feature-flag framework. Instead, each external service is encapsulated in its own module that reads the relevant subset of env vars and exposes a ready-to-use client or throws if required credentials are absent.

## Key files and packages

- `next.config.ts` — Next.js build/runtime config; image remote host allowlist for R2 and Google user content.
- `package.json` — defines `dev`/`build`/`start` scripts that run DB setup and migrations before booting Next.js.
- `drizzle.config.ts` — Drizzle Kit config loaded via `dotenv` from `.env.local`; points to `src/db/schema.ts` and uses `DATABASE_URL`.
- `src/db/index.ts` — Neon HTTP client factory; **enforces** `DATABASE_URL` by throwing if missing.
- `scripts/db-setup.ts` — Idempotent migration runner invoked from npm scripts; loads `.env.local` then runs `migrate()` against `./drizzle`.
- `src/lib/r2.ts` — Cloudflare R2 client built from `CLOUDFLARE_R2_*` + `PROD_CLOUDFLARE_R2_PUBLIC_URL`; guards all operations behind `assertR2Configured()` which throws when credentials/bucket/public URL are missing.
- `src/lib/firebaseAdmin.ts` — Server-side Firebase Admin SDK initialized lazily from `FIREBASE_ADMIN_PRIVATE_KEY`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PROJECT_ID`; returns `{ app: undefined }` when not configured rather than crashing.
- `src/lib/firebase.ts` — Client-side Firebase init from `NEXT_PUBLIC_FIREBASE_*` variables (exposed to browser).
- `src/lib/gemini.ts` — Google GenAI client created with `GEMINI_API_KEY` (defaults to empty string).
- `src/lib/cardImagePipeline.ts` — Reads `CARD_IMAGE_MODAL_URL` and `CARD_IMAGE_MODAL_SECRET` to call the GPU image-processing service.
- `src/app/api/contact-report/route.ts` — Reads `SMTP_FROM`, `SMTP_SECURE` for email delivery.
- `src/app/api/dashboard/*` routes — Read `ADMIN_EMAIL` for dashboard access gating.

## Architecture and conventions

1. **Per-service module pattern.** Each third-party integration lives in `src/lib/<service>.ts` and owns its env var reading. Consumers import the module and get either a working client or a safe fallback — they do not reach into `process.env` themselves.

2. **Fail-fast vs graceful degradation.**
   - Database: hard fail (`throw new Error('DATABASE_URL is not defined...')`).
   - R2: hard fail per operation (`assertR2Configured` throws) so misconfiguration is caught early during the first upload/delete.
   - Firebase Admin: soft fail — logs a warning and returns `undefined` so features degrade gracefully when admin credentials are absent.
   - Gemini: defaults to empty API key, allowing the module to be imported even without a key.

3. **Env var naming convention.**
   - Secrets / server-only: plain uppercase names (`DATABASE_URL`, `GEMINI_API_KEY`, `FIREBASE_ADMIN_PRIVATE_KEY`, `CLOUDFLARE_R2_ACCOUNT_ID`, `CARD_IMAGE_MODAL_SECRET`).
   - Browser-exposed: `NEXT_PUBLIC_` prefix (`NEXT_PUBLIC_FIREBASE_*`).
   - Optional overrides: `PROD_CLOUDFLARE_R2_PUBLIC_URL` alongside `CLOUDFLARE_R2_PUBLIC_URL` for environment switching.

4. **Build-time vs runtime split.** `next.config.ts` holds static build options (Turbopack root, image remote patterns). Runtime behavior is driven entirely by env vars read at module load time.

5. **Migration-driven DB config.** Database schema lives under `src/db/schema.ts` and migrations under `drizzle/`. The `db-setup.ts` script applies them idempotently using the same `DATABASE_URL` consumed by the app.

## Conventions and constraints

- **No `.env` committed.** Only `.env.local` is referenced by scripts; secrets must be supplied by the deployment environment.
- **`DATABASE_URL` is mandatory.** Missing it causes an immediate throw at startup in `src/db/index.ts` and exits with code 1 in `scripts/db-setup.ts`.
- **R2 requires a full credential set.** `ACCOUNT_ID`, `ACCESS_KEY_ID`, `SECRET_ACCESS_KEY` must all be present; otherwise every R2 call throws via `assertR2Configured`.
- **Firebase Admin is optional.** If any of the three admin env vars are missing, initialization is skipped and the module returns `undefined` clients — callers should guard accordingly.
- **Feature gates via env checks.** Preview/tuning endpoints gate functionality with `if (process.env.NODE_ENV !== "development")` checks, effectively disabling certain APIs outside dev.
- **Scripts pre-seed the DB.** `npm run dev` and `npm run build` both invoke `scripts/db-setup.ts` and `scripts/migrate.ts` before starting Next.js, ensuring the database schema is current.
- **Remote image sources are whitelisted.** `next.config.ts` explicitly lists allowed `remotePatterns` for R2 (`*.r2.cloudflarestorage.com`, `*.r2.dev`) and Google user content (`lh3.googleusercontent.com`); images from other hosts will be rejected by Next's image optimization.