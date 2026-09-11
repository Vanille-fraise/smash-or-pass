---
kind: configuration_system
name: Environment-based Configuration via .env.local and process.env
category: configuration_system
scope:
    - '**'
source_files:
    - .env.local
    - next.config.ts
    - drizzle.config.ts
    - src/db/index.ts
    - src/lib/firebase.ts
    - src/lib/r2.ts
    - src/app/api/contact-report/route.ts
    - package.json
---

## What system/approach is used

The application uses a plain **`.env`-based configuration system** driven by Node.js `process.env` variables, with no centralized config module or framework. Secrets and runtime settings are stored in `.env.local` at the repository root and loaded automatically by Next.js for client/server code, plus explicitly via `dotenv.config()` in tooling scripts (e.g. `drizzle.config.ts`, preview-shot helpers). There is no feature-flag system, no YAML/TOML/JSON config files, and no typed configuration loader — every value is read as a string from `process.env` at import or call time.

## Key files and packages

- `.env.local` — single source of all secrets and runtime values (Firebase, Cloudflare R2, Neon Postgres, SMTP, Gemini, Google Search, Modal pipeline, Vercel Stack auth, admin email, contact email).
- `next.config.ts` — Next.js build/runtime config; contains only static options (`turbopack.root`, `images.unoptimized`, `images.remotePatterns` for R2/Google image hosts). No env reads here.
- `drizzle.config.ts` — Drizzle Kit migration config that calls `config({ path: '.env.local' })` then reads `DATABASE_URL` to connect to Neon Postgres.
- `src/db/index.ts` — DB client factory that throws if `DATABASE_URL` is missing, then constructs a Neon HTTP client.
- `src/lib/firebase.ts` — Firebase SDK init using `NEXT_PUBLIC_*` env vars; exports singleton `auth` and `db` instances.
- `src/lib/r2.ts` — Cloudflare R2 S3-compatible client built from `CLOUDFLARE_R2_*` and `PROD_CLOUDFLARE_R2_*` env vars; includes an `assertR2Configured` guard that throws when credentials/bucket/public URL are absent.
- `src/app/api/contact-report/route.ts` — Nodemailer transport configured from `SMTP_*` and `CONTACT_EMAIL`; enforces required env vars via a `getRequiredEnvValue` helper that throws on missing values.
- `package.json` scripts — `dev` and `build` both run `scripts/db-setup.ts` and `scripts/migrate.ts` before starting/building, ensuring DB migrations are applied with env-driven credentials.

## Architecture and conventions

1. **Single `.env.local` file** holds all environment variables. There is no `.env.example` committed; instead, variable names act as documentation. Variables are grouped by service (Firebase, R2, Postgres/Neon, SMTP, Gemini, Google, Modal, Vercel Stack) with comments separating sections.

2. **Client vs server secret scoping via Next.js naming convention**: Public-facing keys use the `NEXT_PUBLIC_` prefix (Firebase web SDK config) so they are bundled into the browser bundle; server-only secrets (admin keys, SMTP password, database URLs, R2 access keys, Modal tokens) are read directly without the prefix and only exist in server-side code.

3. **Per-module env reading**: Each library module imports `process.env` directly where needed rather than passing a config object. This means:
   - `src/lib/firebase.ts` reads Firebase env vars at module load.
   - `src/lib/r2.ts` reads R2 env vars at module load and builds a client instance conditionally based on whether credentials are present.
   - `src/db/index.ts` validates `DATABASE_URL` exists at import time and throws.
   - Route handlers construct their own transport/config objects per request.

4. **Fail-fast validation**: Missing critical env vars cause immediate errors:
   - `src/db/index.ts` throws `'DATABASE_URL is not defined in environment variables'`.
   - `src/lib/r2.ts` `assertR2Configured` throws `'Cloudflare R2 is not fully configured on the server.'`.
   - Contact route's `getRequiredEnvValue` throws `'Missing required environment variable: <name>'` and the route returns a 500 with a user-friendly message.

5. **Dev/prod separation via env var variants**: The same logical setting has dev and prod variants (e.g. `CLOUDFLARE_R2_BUCKET_NAME` vs `PROD_CLOUDFLARE_R2_BUCKET_NAME`, `DATABASE_URL` vs `PROD_DATABASE_URL`, `PUBLIC_URL` vs `PROD_PUBLIC_URL`). Code chooses between them explicitly (e.g. `extractR2Key` checks both public URLs).

6. **Tooling scripts load dotenv explicitly**: `drizzle.config.ts` and several `.preview-shots/*.ts` scripts call `config({ path: '.env.local' })` before accessing `process.env`, because they run outside Next.js's automatic env loading.

7. **Build-time remote resource allowlist**: `next.config.ts` hardcodes allowed `remotePatterns` for image optimization to `*.r2.cloudflarestorage.com`, `*.r2.dev`, and `lh3.googleusercontent.com` — these are effectively compile-time configuration for which external images can be processed.

## Conventions and constraints

- All secrets live in `.env.local`; nothing is hardcoded in source. The repo does not commit secrets but the checked-in `.env.local` contains real credentials (development/dev-prod mix), which is a security concern.
- Required server-side env vars must be present at startup/import; missing values throw rather than returning defaults, except for optional toggles like `NODE_ENV` checks in preview routes.
- Client-bundled configuration is exclusively through `NEXT_PUBLIC_*` variables; there is no other mechanism to expose env to the browser.
- Environment-driven feature toggles are minimal: `MODAL_ACTIVE=true` controls whether the card-image Modal pipeline is used, and `NODE_ENV !== 'development'` guards block preview/debug endpoints in production.
- Database connection strings support both pooled and unpooled variants (`DATABASE_URL` / `DATABASE_URL_UNPOOLED`, `POSTGRES_URL` / `POSTGRES_URL_NON_POOLING`) but only the pooled variant is actively used in code.
- Scripts in `package.json` enforce that DB setup and migrations run before `next dev` and `next build`, tying configuration availability to the build/start lifecycle.