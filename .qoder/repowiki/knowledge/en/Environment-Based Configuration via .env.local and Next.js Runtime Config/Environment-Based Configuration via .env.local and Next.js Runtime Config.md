---
kind: configuration_system
name: Environment-based Configuration via .env.local and Next.js Runtime Config
category: configuration_system
scope:
    - '**'
source_files:
    - .env.local
    - next.config.ts
    - drizzle.config.ts
    - src/db/index.ts
    - scripts/db-setup.ts
    - scripts/migrate.ts
    - src/lib/firebase.ts
    - src/lib/firebaseAdmin.ts
    - src/lib/r2.ts
    - src/lib/gemini.ts
    - src/app/api/contact-report/route.ts
    - package.json
---

## What system/approach is used

The application uses a flat, environment-variable-driven configuration approach centered on a single `.env.local` file at the repository root. There is no centralized config module or typed configuration loader — each service reads its own `process.env.*` values directly from the files that need them (Firebase, Cloudflare R2, Neon Postgres, SMTP, Gemini/Google AI). Build-time configuration lives in TypeScript config files (`next.config.ts`, `drizzle.config.ts`, `postcss.config.mjs`, `tsconfig.json`, `eslint.config.mjs`) and is read by their respective tooling at build/start time.

## Key files and packages

- `.env.local` — the single source of all runtime secrets and service credentials (Firebase, R2, Neon DB, SMTP, Google/Gemini APIs, Vercel Postgres template vars, Neon Stack auth).
- `next.config.ts` — Next.js runtime configuration: enables Turbopack with explicit root, disables image optimization, and whitelists remote image hosts for R2 and Google user avatars.
- `drizzle.config.ts` — Drizzle Kit configuration; explicitly calls `dotenv.config({ path: '.env.local' })` before reading `DATABASE_URL` to drive schema/migration output.
- `src/db/index.ts` — Database client bootstrap; throws immediately if `DATABASE_URL` is missing, then constructs a Neon HTTP client and Drizzle instance.
- `scripts/db-setup.ts` and `scripts/migrate.ts` — Deployment scripts that call `dotenv.config({ path: '.env.local' })` first, then run Drizzle migrations against the Neon database.
- `package.json` scripts — `dev`, `build`, `db:setup`, `db:push`, `db:generate`, `db:studio` orchestrate env loading + migration sequencing.
- Service-specific modules that consume env vars directly:
  - `src/lib/firebase.ts` — reads `NEXT_PUBLIC_FIREBASE_*` variables to initialize Firebase client SDK.
  - `src/lib/firebaseAdmin.ts` — reads `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY` (with `\n` → newline normalization) for server-side admin SDK.
  - `src/lib/r2.ts` — reads `CLOUDFLARE_R2_*` and `PROD_CLOUDFLARE_R2_*` variables to construct an `AwsClient` for S3-compatible uploads/downloads.
  - `src/lib/gemini.ts` — reads `GEMINI_API_KEY` for Google GenAI.
  - `src/app/api/contact-report/route.ts` — reads `SMTP_*` and `CONTACT_EMAIL` for Nodemailer.

## Architecture and conventions

1. **Single `.env.local` as the canonical secret store.** All secrets are declared there. No per-service `.env` files exist. The file mixes public and private keys, database URLs, SMTP credentials, and third-party API tokens.

2. **Next.js public vs. private variable split.** Client-facing Firebase settings use the `NEXT_PUBLIC_` prefix so they are baked into the browser bundle (`NEXT_PUBLIC_FIREBASE_API_KEY`, etc.). Server-only secrets (admin SDK key, R2 secrets, SMTP password, `GEMINI_API_KEY`, `DATABASE_URL`) do not use the `NEXT_PUBLIC_` prefix.

3. **Per-module direct `process.env` access.** There is no shared config object. Each module imports what it needs at module load time: `firebase.ts` reads Firebase vars at import, `r2.ts` reads R2 vars at import and conditionally creates the client based on whether credentials are present, `src/db/index.ts` throws if `DATABASE_URL` is absent.

4. **Explicit dotenv loading in non-Next.js scripts.** Node scripts (`db-setup.ts`, `migrate.ts`, `drizzle.config.ts`) manually call `dotenv.config({ path: '.env.local' })` because `process.env` is not auto-populated outside the Next.js runtime. This is the only place `dotenv` is invoked programmatically.

5. **Build-time vs. runtime separation.** `next.config.ts` and `drizzle.config.ts` are pure TypeScript config files consumed by their respective CLIs. They do not depend on `.env.local` except `drizzle.config.ts`, which loads it explicitly. Application code never reads these files at runtime.

6. **Feature toggles / defaults via constants.** Static behavior flags live in dedicated constant modules rather than env vars — e.g., `src/lib/contact.ts` defines accepted MIME types, max attachment count/size, modal size, and email subject prefix as `as const` exports. These are compile-time constants, not runtime-configurable.

7. **Fallbacks and guards.** `r2.ts` checks `hasCredentials = ACCOUNT_ID && ACCESS_KEY_ID && SECRET_ACCESS_KEY` and sets `r2Client` to `null` when missing; every mutating function asserts configuration via `assertR2Configured()` which throws a descriptive error. `src/db/index.ts` throws early if `DATABASE_URL` is undefined. `firebaseAdmin.ts` normalizes the multiline private key by replacing literal `\n` sequences with actual newlines before initializing the admin SDK.

8. **Production overrides pattern.** `r2.ts` supports a `PROD_CLOUDFLARE_R2_PUBLIC_URL` fallback alongside the primary `PUBLIC_URL`, and `extractR2Key` tries both hostnames when parsing a URL back to a key. `db-setup.ts` and `migrate.ts` also reference `PROD_DATABASE_URL` and `PROD_CLOUDFLARE_R2_*` variables for script-level overrides.

## Conventions and constraints

- **All secrets must be placed in `.env.local`.** There is no `.env.example` or schema validation; the convention is documented implicitly by the presence of one monolithic file.
- **Client-baked secrets must use the `NEXT_PUBLIC_` prefix.** Only the Firebase client config block uses this prefix; all other secrets are server-only and intentionally lack the prefix.
- **Database connection is mandatory at startup.** `src/db/index.ts` throws if `DATABASE_URL` is unset, making the DB connection a hard requirement for any request that touches the data layer.
- **Scripts must explicitly load `.env.local`.** Any standalone Node script (migrations, db setup, Drizzle CLI) must call `dotenv.config({ path: '.env.local' })` before accessing `process.env`; relying on automatic injection is not assumed.
- **Service clients are constructed lazily and guarded.** `r2.ts` builds the `AwsClient` only when all three R2 credentials are present; callers must handle the case where the client is unavailable.
- **No typed configuration schema exists.** There is no zod/envschema/validation layer around `process.env`; correctness relies on developers adding the right keys to `.env.local` and the runtime throwing when required ones are missing.