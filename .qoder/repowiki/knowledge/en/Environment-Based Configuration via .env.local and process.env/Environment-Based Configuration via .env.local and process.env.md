---
kind: configuration_system
name: Environment-based Configuration via .env.local and process.env
category: configuration_system
scope:
    - '**'
source_files:
    - .env.local
    - drizzle.config.ts
    - scripts/db-setup.ts
    - src/db/index.ts
    - src/lib/cardImagePipeline.ts
    - src/app/api/contact-report/route.ts
    - src/lib/firebase.ts
    - next.config.ts
---

## What system/approach is used

The application uses a flat, file-based configuration approach centered on `.env.local` (loaded by `dotenv`) and Node/Next.js `process.env`. There is no centralized config module or schema validator — each subsystem reads the environment variables it needs directly at runtime. The project also uses Next.js's built-in `NEXT_PUBLIC_*` prefix to expose selected secrets to the browser bundle.

## Key files and packages

- `.env.local` — single source of all runtime configuration: Firebase client/admin keys, Cloudflare R2 credentials, Neon database URLs (`DATABASE_URL`, `PROD_DATABASE_URL`), SMTP settings (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `CONTACT_EMAIL`), Google/Gemini/Wikimedia API keys, Modal pipeline credentials (`CARD_IMAGE_MODAL_URL`, `CARD_IMAGE_MODAL_SECRET`), admin email, etc.
- `drizzle.config.ts` — Drizzle Kit config that calls `config({ path: '.env.local' })` then reads `DATABASE_URL` for migrations.
- `scripts/db-setup.ts` — migration runner that also loads `.env.local` via `dotenv` before connecting to Neon.
- `src/db/index.ts` — DB client factory that throws if `DATABASE_URL` is missing; connects via `@neondatabase/serverless`.
- `src/lib/cardImagePipeline.ts` — central driver for the card-image processing pipeline; reads `CARD_IMAGE_MODAL_URL` and `CARD_IMAGE_MODAL_SECRET` lazily so local transports can run without Modal configured.
- `src/app/api/contact-report/route.ts` — SMTP mailer with a `getRequiredEnvValue` helper that validates required SMTP env vars at request time.
- `src/lib/firebase.ts` — reads `NEXT_PUBLIC_FIREBASE_*` variables for the browser-side Firebase SDK.
- `next.config.ts` — static Next.js config (no env loading); declares allowed image remote patterns for Cloudflare R2 and Google user content.
- `.preview-shots/*.ts` — test/preview scripts that explicitly call `config({ path: '.env.local' })` before importing anything that touches `DATABASE_URL`.

## Architecture and conventions

1. **Single env file per environment.** All secrets live in `.env.local`; there are no separate staging/prod env files checked in. Production values are expected to be injected by the hosting platform (Vercel) as environment variables, while development uses the local file.
2. **No config loader abstraction.** Each module imports `dotenv` (or relies on Next.js auto-loading) and reads `process.env` directly. There is no shared `getConfig()` function or typed config object.
3. **Required vs optional env vars are enforced inline.** `src/db/index.ts` throws immediately when `DATABASE_URL` is absent. `contact-report/route.ts` defines a `getRequiredEnvValue` helper that throws on missing required SMTP variables. Optional values fall back to defaults (e.g. `SMTP_FROM || smtpUser`, `SMTP_SECURE` parsed from a whitelist of truthy strings).
4. **Client vs server secrets are separated by naming convention.** Variables prefixed `NEXT_PUBLIC_` (Firebase keys, Neon Stack publishable key) are intentionally exposed to the browser; everything else stays server-only.
5. **Tooling scripts load `.env.local` explicitly.** Drizzle CLI config and `scripts/db-setup.ts` both call `config({ path: '.env.local' })` before using `process.env.DATABASE_URL`, because they run outside Next.js's automatic env loading.
6. **Feature toggles via env.** Preview/debug endpoints under `src/app/api/preview/*` gate their behavior on `process.env.NODE_ENV !== 'development'`, effectively disabling them in production builds.
7. **External service configs are grouped by purpose in `.env.local`** — Firebase, Cloudflare R2, Neon/Postgres, SMTP, Google/Gemini, Modal pipeline, Wikimedia — making it easy to audit what third-party services are wired up.

## Conventions and constraints

- **Database URL is mandatory at startup.** `src/db/index.ts` throws `'DATABASE_URL is not defined in environment variables'` if missing; `scripts/db-setup.ts` exits with code 1 when `DATABASE_URL` is unset.
- **Card-image pipeline requires two env vars.** `cardImagePipeline.ts` throws `'Card image pipeline is not configured: set CARD_IMAGE_MODAL_URL and CARD_IMAGE_MODAL_SECRET.'` when either is absent.
- **SMTP delivery requires a full set of variables.** `contact-report/route.ts` enforces `SMTP_HOST`, `SMTP_PORT` (validated as integer), `SMTP_USER`, `SMTP_PASS`, and `CONTACT_EMAIL`; missing any of these returns a 500 with a "not configured" message rather than crashing the whole app.
- **Preview/dev-only routes are guarded by `NODE_ENV`.** Three preview API routes check `process.env.NODE_ENV !== 'development'` and reject requests otherwise, preventing accidental exposure of dev tooling in production.
- **Drizzle migrations read from `.env.local` only.** `drizzle.config.ts` hardcodes `path: '.env.local'`, so running `drizzle-kit` commands depends on that file being present locally.
- **No schema validation of env values.** Values are read as raw strings; parsing/validation happens ad-hoc (e.g. `Number.parseInt(..., 10)` for `SMTP_PORT`, a `Set` of truthy strings for `SMTP_SECURE`).
- **Production overrides use distinct variable names.** `PROD_DATABASE_URL`, `PROD_CLOUDFLARE_R2_*` variables exist alongside dev counterparts, suggesting a convention where production environments may override these through platform-specific env injection.