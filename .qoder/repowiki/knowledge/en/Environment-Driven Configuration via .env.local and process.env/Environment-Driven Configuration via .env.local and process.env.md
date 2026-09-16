---
kind: configuration_system
name: Environment-Driven Configuration via .env.local and process.env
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
    - src/lib/cardImagePipeline.ts
    - src/app/api/contact-report/route.ts
---

## What system/approach is used

The application uses a flat, environment-variable-based configuration system with no dedicated config framework. All runtime configuration is read directly from `process.env` at module load or request time, sourced primarily from a single `.env.local` file in the repository root (loaded by Node/Next.js automatically; Drizzle Kit explicitly loads it via `dotenv`). There are no YAML/JSON/TOML config files, no feature-flag service, and no centralized config loader — each subsystem reads only the variables it needs.

## Key files and packages

- `.env.local` — the single source of all secrets and runtime settings (Firebase client/admin, Cloudflare R2, Neon database URLs, SMTP, Google/Gemini APIs, Modal pipeline credentials, admin email, etc.).
- `next.config.ts` — Next.js build/runtime config: disables image optimization (`images.unoptimized: true`) and whitelists remote image domains for R2 and Google user avatars.
- `drizzle.config.ts` — Drizzle Kit config that loads `.env.local` via `dotenv` and reads `DATABASE_URL` to connect to Neon Postgres.
- `src/db/index.ts` — creates the Neon HTTP client; throws immediately if `DATABASE_URL` is missing.
- `src/lib/firebase.ts` — initializes Firebase client SDK using `NEXT_PUBLIC_*` env vars; exported `auth` and `db` instances are singleton-initialized per app instance.
- `src/lib/firebaseAdmin.ts` — server-side Firebase Admin SDK initialization using `FIREBASE_ADMIN_*` env vars; returns undefined gracefully when credentials are absent.
- `src/lib/cardImagePipeline.ts` — reads `CARD_IMAGE_MODAL_URL` and `CARD_IMAGE_MODAL_SECRET` lazily via `readModalConfig()` before calling the Modal backend; enforces presence with an explicit thrown error.
- `src/app/api/contact-report/route.ts` — constructs a `MailConfiguration` object from `SMTP_*`, `CONTACT_EMAIL` env vars; validates `SMTP_PORT` is numeric and `SMTP_SECURE` against a whitelist of truthy strings.
- `scripts/*.ts` — data-prep scripts also consume `DATABASE_URL`, R2 credentials, and other env vars directly from `process.env`.

## Architecture and conventions

1. **Single-file secrets store**: `.env.local` is the canonical place for all configuration. It groups related keys into logical blocks (Firebase, Cloudflare R2, Database, SMTP, Google/Wikimedia, Modal) separated by comment headers.
2. **Client vs server secret separation**: Public-facing values use the `NEXT_PUBLIC_` prefix (Firebase client config, Stack project ID/publishable key) so they are bundled into the browser bundle; sensitive values (admin private key, SMTP password, database URLs, R2 secrets) have no such prefix and are only available on the server side.
3. **Fail-fast on missing required config**: Modules that absolutely need a variable throw or return early:
   - `src/db/index.ts` throws `'DATABASE_URL is not defined in environment variables'` at import time.
   - `cardImagePipeline.ts` throws `'Card image pipeline is not configured...'` when modal URL/secret are missing.
   - `contact-report/route.ts` wraps every required SMTP/env var in a `getRequiredEnvValue` helper that throws on empty strings.
4. **Graceful degradation for optional services**: `firebaseAdmin.ts` logs a warning and returns `{ app: undefined, auth: undefined }` when admin credentials are absent, rather than crashing — allowing the rest of the app to run without Firebase Admin features.
5. **Per-service configuration objects**: Rather than scattering `process.env.X` calls everywhere, each subsystem builds a small typed config object once per request/module scope (e.g., `MailConfiguration` in the contact route, `firebaseConfig` in `firebase.ts`, `readModalConfig()` returning `{ url, secret }`).
6. **Environment-specific variants**: The `.env.local` contains both dev and prod variants of some keys (e.g., `DATABASE_URL` vs `PROD_DATABASE_URL`, `CLOUDFLARE_R2_*` vs `PROD_CLOUDFLARE_R2_*`), suggesting deployment-time selection via platform environment variables (Vercel) overrides the local file.
7. **Build-time vs runtime split**: `next.config.ts` holds immutable build-time configuration (image domains, Turbopack root). Runtime configuration flows exclusively through `process.env`.

## Conventions and constraints

- **All secrets live in `.env.local`** — there are no other `.env.*` files committed to the repo. Scripts and tooling (Drizzle Kit) explicitly load this file.
- **Public vs private boundary is enforced by the `NEXT_PUBLIC_` prefix** — anything prefixed is intentionally exposed to the browser bundle; everything else is server-only.
- **Missing required env vars cause hard failures** — database connections, card-image pipeline, and SMTP sending all abort with descriptive errors rather than silently defaulting.
- **Optional integrations degrade gracefully** — Firebase Admin SDK initialization checks for credential presence and warns instead of throwing, so the app can start even if admin features are disabled.
- **Numeric and boolean env vars are parsed locally** — `SMTP_PORT` is parsed with `Number.parseInt(..., 10)` and validated; `SMTP_SECURE` is checked against a whitelist set `{'1','true','yes'}` rather than relying on loose truthiness.
- **No feature flags or dynamic reload**: Configuration is loaded once per process/module lifecycle. There is no hot-reload of env changes at runtime, no feature flag toggles, and no config validation schema beyond manual checks.