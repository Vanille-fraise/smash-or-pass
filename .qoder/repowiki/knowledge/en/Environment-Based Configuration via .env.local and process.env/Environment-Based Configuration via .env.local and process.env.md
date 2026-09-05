---
kind: configuration_system
name: Environment-Based Configuration via .env.local and process.env
category: configuration_system
scope:
    - '**'
source_files:
    - .env.local
    - drizzle.config.ts
    - src/db/index.ts
    - src/lib/firebase.ts
    - src/app/api/contact-report/route.ts
    - next.config.ts
    - package.json
---

## Overview

This Next.js 16 application uses a straightforward environment-variable-based configuration system. There is no centralized config module or framework (e.g., `@vercel/feature-flags`, `conf`, `config`); instead, runtime settings are loaded directly from Node's `process.env`, with values defined in `.env.local`. The project follows Next.js conventions for client/server secret separation using the `NEXT_PUBLIC_` prefix.

## Key Files and Where Configuration Is Loaded

- **`.env.local`** — single source of truth for all secrets and runtime options: Firebase, Cloudflare R2, Neon Postgres, SMTP, Google APIs, Wikimedia, admin email, etc. It also defines both dev (`DATABASE_URL`) and prod (`PROD_DATABASE_URL`) connection strings.
- **`drizzle.config.ts`** — loads `.env.local` explicitly via `dotenv.config({ path: '.env.local' })` before reading `DATABASE_URL` to configure Drizzle Kit migrations.
- **`src/db/index.ts`** — requires `DATABASE_URL` at import time; throws `Error('DATABASE_URL is not defined in environment variables')` if missing, then constructs the Neon/Drizzle client.
- **`src/lib/firebase.ts`** — reads `NEXT_PUBLIC_FIREBASE_*` keys into a `firebaseConfig` object and initializes Firebase once via `getApps()` guard.
- **`src/app/api/contact-report/route.ts`** — centralizes SMTP/config loading through a local `getRequiredEnvValue(name)` helper that trims whitespace and throws on missing values; builds a `MailConfiguration` object consumed by nodemailer.
- **`next.config.ts`** — hardcodes image remote patterns for `*.r2.cloudflarestorage.com`, `*.r2.dev`, and `lh3.googleusercontent.com`; no env-driven toggles here.
- **`package.json` scripts** — `dev` and `build` invoke `scripts/db-setup.ts` and `scripts/migrate.ts` before starting/building, ensuring DB state is ready.

## Architecture and Conventions

1. **Single-file env store**: All secrets live in one `.env.local` file. There are no per-environment files (no `.env.production`, `.env.development`) — environment differentiation is done by choosing different variable names (e.g., `DATABASE_URL` vs `PROD_DATABASE_URL`).

2. **Next.js public/private split**: Client-facing keys use the `NEXT_PUBLIC_` prefix (Firebase keys, Stack project ID/publishable key) so they are bundled into the browser. Server-only secrets (SMTP credentials, private keys, `FIREBASE_ADMIN_PRIVATE_KEY`, `PROD_CLOUDFLARE_R2_*`) have no such prefix.

3. **Fail-fast initialization**: `src/db/index.ts` throws immediately when `DATABASE_URL` is absent, preventing the app from running with an invalid database connection. This is the only explicit validation in the codebase.

4. **Per-feature env groups**: Variables are grouped by service in `.env.local` with comments (Firebase, Cloudflare R2, Neon/Postgres, Vercel Postgres templates, Neon Auth, SMTP, Google, Wikimedia). This is purely organizational — there is no programmatic grouping.

5. **Optional fallbacks**: Some values fall back to defaults within the same request scope. For example, `fromEmail` falls back to `SMTP_USER` if `SMTP_FROM` is unset; `SMTP_SECURE` is coerced via a `Set` of true-like strings.

6. **Dev-only guards**: Two preview routes (`src/app/api/preview/parallax/file/[...path]/route.ts`, `src/app/api/preview/parallax/manifest/route.ts`) gate functionality behind `process.env.NODE_ENV !== "development"`, effectively disabling them outside development.

7. **Script-time env loading**: Drizzle CLI config (`drizzle.config.ts`) manually calls `dotenv.config({ path: '.env.local' })` because it runs outside Next.js's built-in env loader. Application code does not do this — it relies on Next.js's automatic `process.env` injection.

## Constraints and Enforced Rules

- **`DATABASE_URL` is mandatory** for server-side DB access; absence causes an immediate thrown error at module load time (`src/db/index.ts`).
- **Contact SMTP must be fully configured**; the contact route wraps every required SMTP variable in a `getRequiredEnvValue` helper that throws on missing input, and the catch block returns a 500 JSON response indicating delivery is unconfigured.
- **Client-bundled keys must use `NEXT_PUBLIC_`**: All Firebase client keys in `src/lib/firebase.ts` are read via `process.env.NEXT_PUBLIC_FIREBASE_*`, following Next.js convention for exposing env vars to the browser.
- **Image remote origins are whitelisted in `next.config.ts`**: Only the three specified hostnames are allowed for `next/image` fetching; other domains will be rejected at build/runtime by Next.js's image optimization.
- **No feature flags or toggle system**: The codebase has no runtime feature flag mechanism; behavior differences are controlled solely by environment variables (e.g., `NODE_ENV` checks).

## What Is NOT Present

- No dedicated `config/` directory or typed configuration module.
- No schema validation for env vars beyond the single `DATABASE_URL` check and the SMTP helper.
- No separate staging/prod env files — environment switching is done by swapping which variables are set in the deployment platform's environment settings (Vercel), while `.env.local` serves as the local reference.
- No secrets rotation or vault integration; secrets are stored as plain text in `.env.local`.