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
    - package.json
---

## Overview

This Next.js application uses a flat, environment-variable-driven configuration system. There is no centralized config module or typed configuration loader; instead, every service (database, Firebase, Cloudflare R2, SMTP, Gemini AI, Neon Auth) reads its settings directly from `process.env` at runtime. The primary configuration file is `.env.local`, which holds all secrets and connection strings for both development and production.

## Key Files

- `.env.local` — the single source of truth for all runtime configuration: Firebase client/admin keys, Cloudflare R2 credentials, Neon/Postgres connection strings, SMTP settings, Google/Gemini API keys, Neon Stack auth variables, contact email, admin email, Modal image-model credentials, and feature toggles (`MODAL=true`).
- `next.config.ts` — Next.js build/runtime configuration (Turbopack root, image optimization disabled with explicit `remotePatterns` for R2 and Google user avatars).
- `drizzle.config.ts` — Drizzle Kit migration config that loads `.env.local` via `dotenv` and reads `DATABASE_URL` to connect to Neon.
- `src/db/index.ts` — Database client bootstrap; throws if `DATABASE_URL` is missing, then creates a Neon/Drizzle instance.
- `src/lib/firebase.ts` — Client-side Firebase initialization using `NEXT_PUBLIC_*` env vars.
- `src/lib/firebaseAdmin.ts` — Server-side Firebase Admin SDK initialization using `FIREBASE_ADMIN_*` env vars.
- `src/lib/r2.ts`, `src/lib/gemini.ts`, `src/app/api/contact-report/route.ts`, etc. — Service-specific modules that read their respective env vars inline.

## Architecture and Conventions

1. **Flat `.env.local` file** — All configuration lives in one file at the repository root. There are no per-environment files (e.g., `.env.production`) committed to the repo; environment separation is achieved by supplying different values through the deployment platform (Vercel) or by overriding `.env.local` locally.

2. **No typed configuration layer** — The app does not define a schema, Zod validation, or typed config object. Each module reads `process.env` directly where it needs it. Required server-side variables like `DATABASE_URL` are validated with an explicit `if (!process.env.DATABASE_URL) throw new Error(...)` guard at startup.

3. **Public vs. private variable convention** — Variables intended for the browser are prefixed with `NEXT_PUBLIC_` (Firebase client config, Neon Stack publishable key). Server-only secrets use plain names (`FIREBASE_ADMIN_PRIVATE_KEY`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `SMTP_PASS`, `GEMINI_API_KEY`, `PROD_DATABASE_URL`). This follows Next.js's built-in public/private split.

4. **Service-scoped grouping** — Within `.env.local`, variables are grouped by service with blank-line separators: Firebase client, Firebase Admin, Cloudflare R2, database (with both pooled/unpooled variants), Neon Stack, SMTP, Google/Gemini, Wikimedia, Modal, and miscellaneous flags.

5. **Tooling consumes env independently** — Drizzle Kit (`drizzle.config.ts`) explicitly calls `config({ path: '.env.local' })` so migrations work even when run outside the Next.js process. Scripts under `scripts/` rely on Node's default `process.env` loading from `.env.local`.

6. **Feature flags as boolean env vars** — Flags like `MODAL=true` are used to gate optional functionality (image model processing) rather than through a dedicated feature flag system.

7. **Next.js config is static** — `next.config.ts` contains only compile-time/build-time options (Turbopack, image domains); no runtime configuration is loaded there.

## Conventions and Constraints

- **Server-side required env must be present**: `src/db/index.ts` enforces that `DATABASE_URL` is defined at runtime by throwing an error otherwise. Other services assume their env vars exist without similar guards (e.g., `firebaseAdmin.ts` checks for missing keys but does not throw uniformly).
- **Secrets live in `.env.local`**: The repository includes a real `.env.local` with actual credentials (Firebase, R2, Neon, SMTP, Gemini, Modal). In practice this file should be gitignored; the presence here indicates local development usage.
- **No config validation library**: There is no Zod, Yup, or similar validation of configuration shape or types. Correctness relies on developers knowing the expected variable names.
- **Environment separation is external**: The repo does not manage multiple `.env.*` files; environment differences are expected to be provided by the hosting platform (Vercel environment variables) or by swapping `.env.local`.
- **Database connection string naming**: Both `DATABASE_URL` and `POSTGRES_URL*` / `PG*` variables are present, reflecting compatibility with multiple toolchains (Neon, Prisma-style conventions), though the app itself only uses `DATABASE_URL`.
- **R2 credential variants**: Development and production R2 access keys are stored side-by-side (`CLOUDFLARE_R2_*` vs `PROD_CLOUDFLARE_R2_*`), suggesting conditional logic elsewhere selects between them based on environment.